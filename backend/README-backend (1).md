# VoiceBank – Backend and Database (Supabase)

VoiceBank has no server of its own (no PHP, no MySQL). The Expo / React Native app talks straight to **Supabase**, which gives us:

- **Supabase Auth** – sign up, log in, sessions
- **Postgres database** – all the data
- **Database functions (RPC)** – the rules that must not be trusted to the phone (PIN checks, moving money)
- **Row Level Security (RLS)** – who is allowed to see or change which rows

The app calls Supabase with the `supabase` client in `components/lib/supabase.ts`.

> **Important:** the money in this app is a number in our own database. There is no real bank behind it. Real transfers and real account-name checks would need a payment provider (for example Paystack or Flutterwave).

---

## 1. Big picture

```
 Expo app  ──(supabase-js)──►  Supabase
   │                              ├─ Auth            (who is this user?)
   │                              ├─ Tables          users, accounts, transactions
   │                              ├─ RLS + GRANTs    (what may they read/change?)
   │                              └─ Functions (RPC) save_signup_profile, link_bank_account,
   │                                                 lookup_account, transfer_money,
   │                                                 get_my_transactions,
   │                                                 get_login_email_by_username
   └─ Phone only: SecureStore (fingerprint login)
```

(The calls the frontend makes are documented in section 5.)

Rule of thumb used everywhere: **the app may read simple things directly. Anything that checks a PIN, changes a balance or reads someone else's data goes through a database function.**

---

## 2. Tables

### `public.users` (one row per person)
| Column | Notes |
|---|---|
| `user_id` | Same id as the Supabase Auth user (`auth.users.id`) |
| `username` | No spaces. Used to log in |
| `email` | Copied from Auth |
| `phone` | From signup |
| `pin_hash` | The 6-digit PIN, hashed (bcrypt). **Temporary** – see "Where the PIN lives" |
| `theme_preference` | `light`, `dark` or `device` |
| `language_preference` | |
| `voice_speed` | 0–100, default 50 |
| `voice_volume` | 0–100, default 70 |
| `fingerprint_enabled` | true/false, default false |
| `created_at` | |

### `public.accounts` (the bank account a user links)
| Column | Notes |
|---|---|
| `account_id` | Auto id |
| `user_id` | Owner (`users.user_id`, deleted with the user) |
| `account_number` | 10 digits, **unique** across the app |
| `account_name` | Name shown to people who send money to this account |
| `bank_name` | One of: Zenith Bank, UBA, Access Bank, Eco Bank, GT Bank |
| `balance` | Money. Cannot go below 0 |
| `pin_hash` | The transaction PIN, hashed |
| `failed_pin_attempts` | Wrong PINs in a row |
| `pin_locked_until` | If set and in the future, transfers are locked |
| `created_at` | |

### `public.transactions` (every transfer)
Columns used by the app: `transaction_id`, `sender_account_id`, `receiver_account_id`, `amount`, `fee`, `transaction_type`, `status` (`success`, `failed`, `pending`), `created_at`.

> The `CREATE TABLE` for `transactions` was run earlier from a separate script that is not in the `.sql` files listed below. Add it to your repo so a fresh database can be rebuilt.

---

## 3. Sign up and login

### Why the PIN is also the Supabase password
Supabase Auth needs a password. VoiceBank uses the **6-digit PIN as that password**, so login is *username + PIN*.

> In Supabase: **Authentication → Providers → Email → turn OFF "Confirm email"**. If it is on, signup waits for an email link and the app gets no session.

### Sign up (2 steps)
1. **Details** – the app calls `supabase.auth.signUp({ email, password: PIN })`. Because email confirmation is off, the user is signed in straight away. Then it calls the function **`save_signup_profile(p_username, p_phone, p_transaction_pin)`**, which:
   - rejects usernames with spaces and PINs that are not exactly 6 digits
   - creates (or updates) the user's row in `users`
   - stores the PIN as a bcrypt hash (`crypt(pin, gen_salt('bf'))`) – **never the plain PIN**
2. **Link bank** – the app calls **`link_bank_account(p_bank_name, p_account_number, p_account_name)`**, which:
   - checks the user is signed in and the account number is 10 digits
   - copies the PIN hash from `users` onto the new account, then clears it from `users`
   - refuses an account that is already linked

### Log in
1. The app asks **`get_login_email_by_username(p_username)`** for the email behind the username.
2. It calls `supabase.auth.signInWithPassword({ email, password: PIN })`.
3. Wrong username or PIN gives the same message either way: "Invalid username or PIN."

### Sessions
Supabase keeps the session on the phone and refreshes it. **There is no sessions table to build.** Screens call `supabase.auth.getUser()`; if there is no user they go to the login page. **Log out** is `supabase.auth.signOut({ scope: "local" })`.

### Fingerprint login (phone side)
Fingerprint only **unlocks the login page**. It does not approve transfers.
- The on/off switch is `users.fingerprint_enabled`.
- When it is on, after a normal PIN login the app keeps the username and PIN in the phone's **SecureStore**, and the fingerprint button appears on the login page.
- Tapping it asks for the fingerprint, reads the saved username/PIN and logs in the normal way above.
- Turning it off (or logging in while it is off) deletes what the phone saved.

---

## 4. Database functions (RPC)

| Function | Used by | What it does |
|---|---|---|
| `save_signup_profile(username, phone, pin)` | Sign up | Creates the profile and hashes the PIN |
| `get_login_email_by_username(username)` | Login | Returns the email for a username |
| `link_bank_account(bank, number, name)` | Link bank | Creates the account and moves the PIN hash onto it |
| `lookup_account(account_number)` | Send money | Returns `account_name`, `bank_name`, `is_own` for a 10-digit number |
| `transfer_money(receiver_account, amount, pin)` | Confirm transfer | Does the whole transfer (below) |
| `get_my_transactions()` | Transactions screen | The user's last 100 sent and received transfers, newest first, with the other person's name, bank and account |

The functions are `security definer` with a fixed `search_path`. That means they run with the database owner's rights, which is how they can read another user's account name without giving the app permission to read other people's accounts.

### How `transfer_money` works
It is one function call, so if anything fails nothing is changed.

1. Must be signed in. Amount must be above 0 with at most 2 decimals. Receiver must be 10 digits.
2. Finds the sender's first account and **locks that row** (`for update`) so two transfers can't spend the same money.
3. If the account is locked, returns `locked` with the minutes left.
4. Checks the PIN against `accounts.pin_hash`.
   - Wrong: adds 1 to `failed_pin_attempts` and returns `wrong_pin` with `attempts_left`.
   - **5 wrong PINs lock transfers for 15 minutes.**
5. Finds the receiver (`receiver_not_found`), refuses sending to yourself (`self_transfer`).
6. Needs `balance ≥ amount + fee` (`insufficient_funds`). **The fee is 10 naira.**
7. Takes `amount + fee` from the sender, adds `amount` to the receiver, writes a `transactions` row, resets the PIN counter, and returns `success` with the `transaction_id`.

Expected problems come back as a **status in the result** (not an error). An error would undo the database changes, including the wrong-PIN count, and the lockout would never work. The app turns each status into a message (and reads it aloud).

> The fee exists in two places: `c_fee` in `transfer_money` and `TRANSFER_FEE` in `confirm-transfer.tsx`, plus the FAQ text on the profile page. Change all of them together.

---

## 5. API reference (for the frontend developer)

There is no REST server to deploy and no custom URLs to remember. The app uses the **supabase-js** client. Every call below is a function on that client, and Supabase turns it into an HTTPS request to your project.

```ts
import { supabase } from '@/components/lib/supabase';
```

### 5.1 How calls work

| Kind | Code | Used for |
|---|---|---|
| Auth | `supabase.auth.*` | sign up, log in, log out, who am I |
| Function (RPC) | `supabase.rpc('name', { ...params })` | PIN checks, money, anything private |
| Table read | `supabase.from('table').select(...)` | simple reads of your own rows |
| Table update | `supabase.from('table').update(...)` | simple changes to your own row |

**Every call returns `{ data, error }`. It does not throw.** Always check `error` first:

```ts
const { data, error } = await supabase.rpc('lookup_account', { p_account_number: '0123456789' });
if (error) { /* show error.message */ return; }
```

- `error.message` is readable text. For database functions it is the text the function raised, for example `Account number must be 10 digits`.
- `error.code` is a short code (for example `42501` = permission denied, `PGRST202` = function not found / schema cache not reloaded).
- A network problem comes back as an `error` whose message mentions `network` or `fetch`. For a transfer, treat that as **result unknown** and tell the user to check Transaction History before trying again.

**Who is signed in?** Calls made after login automatically carry the user's session. Inside the database this is `auth.uid()`. The app never sends a user id for "me". Check on screen load:

```ts
const { data: auth } = await supabase.auth.getUser();
if (!auth?.user) router.replace('/(auth)/login');
```

### 5.2 Auth

#### Sign up
```ts
const { data, error } = await supabase.auth.signUp({ email, password: pin }); // pin = the 6 digits
```
- `password` is the user's 6-digit PIN.
- Success: `data.session` is set and the user is signed in. If `data.session` is `null`, "Confirm email" is still on in Supabase. Turn it off.
- Then immediately call `save_signup_profile` (5.3).

#### Log in
Two steps. Login is by **username**, but Supabase logs in by email.
```ts
const { data: email, error: lookupError } =
  await supabase.rpc('get_login_email_by_username', { p_username: username.trim() });
if (lookupError || !email) throw new Error('Invalid username or PIN.');

const { error } = await supabase.auth.signInWithPassword({ email, password: pin });
if (error) throw new Error('Invalid username or PIN.');
```
Show the same message for an unknown username and a wrong PIN, so nobody can tell which usernames exist.

#### Log out
```ts
await supabase.auth.signOut({ scope: 'local' }); // then router.replace('/(auth)/login')
```

### 5.3 Functions (RPC)

All functions need a signed-in user, except `get_login_email_by_username`.

#### `save_signup_profile`
Creates the user's profile and stores the hashed PIN. Call once, right after `signUp`.

| Parameter | Type | Rules |
|---|---|---|
| `p_username` | text | no spaces |
| `p_phone` | text | |
| `p_transaction_pin` | text | exactly 6 digits |

Returns: nothing (`data` is `null`).
Errors (`error.message`): `Not authenticated`, `Username cannot contain spaces`, `PIN must be exactly 6 digits`.
```ts
const { error } = await supabase.rpc('save_signup_profile', {
  p_username: username, p_phone: phone, p_transaction_pin: pin,
});
```

#### `get_login_email_by_username`
| Parameter | Type |
|---|---|
| `p_username` | text |

Returns: the email as text, or `null` if the username does not exist. Works before login.

#### `link_bank_account`
Creates the user's bank account and moves the PIN onto it.

| Parameter | Type | Rules |
|---|---|---|
| `p_bank_name` | text | `Zenith Bank`, `UBA`, `Access Bank`, `Eco Bank` or `GT Bank` |
| `p_account_number` | text | exactly 10 digits |
| `p_account_name` | text | name to show to senders |

Returns: nothing.
Errors: `Not authenticated`, `Account number must be 10 digits`, `Transaction PIN not found`, `This account is already linked`. A bank name outside the five fails with a database check error.

#### `lookup_account`
Finds the owner of an account number. Used on Send money to show the recipient's name.

| Parameter | Type |
|---|---|
| `p_account_number` | text (10 digits) |

Returns an **array**: empty if not found, otherwise one row:
```json
[{ "account_name": "Ada Obi", "bank_name": "GT Bank", "is_own": false }]
```
`is_own: true` means it is the signed-in user's own account (block sending to it).
```ts
const { data, error } = await supabase.rpc('lookup_account', { p_account_number: number });
const found = data?.[0];   // undefined = not found
```

#### `transfer_money`
Sends money from the signed-in user's account. Checks the PIN, the lock, the balance and the receiver, then moves the money and records it, all in one step.

| Parameter | Type | Rules |
|---|---|---|
| `p_receiver_account` | text | 10 digits |
| `p_amount` | number | above 0, at most 2 decimals. The fee is added on top |
| `p_pin` | text | the user's 6-digit PIN |

**Returns an object with a `status`.** Refusals are statuses, not `error`, so the wrong-PIN count is kept. Only unexpected problems (not signed in, network) arrive as `error`.

| `status` | Meaning | Extra fields | What the app does |
|---|---|---|---|
| `success` | Money moved | `transaction_id` | Go to the success screen |
| `wrong_pin` | PIN incorrect | `attempts_left` | Stay on confirm, clear the PIN, show the message |
| `locked` | 5 wrong PINs | `minutes_left` | Failed screen |
| `insufficient_funds` | Balance is below amount + fee | | Failed screen |
| `receiver_not_found` | No such account | | Failed screen |
| `self_transfer` | Receiver is the sender | | Failed screen |
| `invalid_amount` | Amount not valid | | Failed screen |
| `no_account` | User has not linked a bank | | Failed screen |

```ts
const { data, error } = await supabase.rpc('transfer_money', {
  p_receiver_account: accountNumber, p_amount: amount, p_pin: pin,
});
if (error) { /* result unknown: tell the user to check history */ }
else if (data.status === 'success') { /* data.transaction_id */ }
```
Examples of `data`:
```json
{ "status": "success", "transaction_id": 42 }
{ "status": "wrong_pin", "attempts_left": 3 }
{ "status": "locked", "minutes_left": 15 }
```
Rules: **fee = 10 naira** (total taken = amount + 10); **5 wrong PINs lock transfers for 15 minutes**; sends from the user's first linked account.

#### `get_my_transactions`
No parameters. Returns up to 100 rows, newest first, both money sent and received.

| Field | Type | Notes |
|---|---|---|
| `transaction_id` | number | |
| `direction` | `"out"` or `"in"` | `out` = the user sent it |
| `amount` | number | not including the fee |
| `fee` | number | |
| `status` | `"success"`, `"failed"` or `"pending"` | |
| `created_at` | ISO date string | the app trims it to milliseconds before `new Date(...)` |
| `counterparty_name` | string | the other person |
| `counterparty_bank` | string | |
| `counterparty_account` | string | |

```ts
const { data, error } = await supabase.rpc('get_my_transactions');
```

### 5.4 Direct table reads and updates

Allowed only on the signed-in user's own rows, and only on the listed columns. Anything else is refused with a permission error.

**Read the profile** (`users`)
```ts
await supabase.from('users')
  .select('username, phone, email, theme_preference, voice_speed, voice_volume, fingerprint_enabled')
  .eq('user_id', user.id)
  .maybeSingle();
```
Readable columns: `user_id, username, email, phone, theme_preference, language_preference, created_at, voice_speed, voice_volume, fingerprint_enabled`. **`pin_hash` is never readable.**

**Update the profile** (`users`)
```ts
await supabase.from('users').update({ theme_preference: 'dark' }).eq('user_id', user.id);
```
Updatable columns: `username, phone, theme_preference, language_preference, voice_speed, voice_volume, fingerprint_enabled`.

| Column | Allowed values |
|---|---|
| `theme_preference` | `'light'`, `'dark'`, `'device'` (system) |
| `voice_speed` | whole number 0–100 |
| `voice_volume` | whole number 0–100 |
| `fingerprint_enabled` | `true` / `false` |

**Read the account** (`accounts`)
```ts
await supabase.from('accounts')
  .select('account_number, account_name, bank_name, balance')
  .eq('user_id', user.id)
  .order('account_id', { ascending: true })
  .limit(1)
  .maybeSingle();
```
Readable columns: `account_id, user_id, account_number, account_name, bank_name, balance, created_at`. **The app cannot change `balance`, and cannot read `pin_hash`.** Money only moves through `transfer_money`.

### 5.5 Common errors

| You see | Cause | Fix |
|---|---|---|
| `Could not find the function public.xxx ... in the schema cache` (`PGRST202`) | Function not created yet, or the API has not reloaded | Run its SQL script, then `notify pgrst, 'reload schema';` |
| `permission denied for table ...` (`42501`) | Column not granted | Add the column to the `grant select/update (...)` lines |
| `signUp` returns no session | "Confirm email" is on | Authentication, Providers, Email: turn it off |
| `relation "public.xxx" does not exist` | Script order | Run the scripts in the order in section 7 |
| Every call returns empty or `null` data after login | No signed-in session | Log in again; check `getUser()` |
| A screen shows "Could not load your settings." | `settings.sql` has not been run | Run it |

---

## 6. Security

- **RLS is on** for `users` and `accounts`. A user can only select their own rows.
- **Column-level permissions.** Access to `users` and `accounts` is revoked, then granted column by column.
  - `pin_hash` is never readable by the app. A 6-digit PIN has only 1,000,000 combinations, so a readable hash could be cracked.
  - `balance` on `accounts` can be read but **not updated** by the app. Only `transfer_money` changes it.
  - On `users` the app may update only: `username`, `phone`, `theme_preference`, `language_preference`, `voice_speed`, `voice_volume`, `fingerprint_enabled`.
- **New columns need their own GRANT.** If you add a column and the app can't read/save it, add it to the `grant select (...)` / `grant update (...)` lines.
- Functions that should only run when signed in have `revoke ... from public, anon` and `grant execute ... to authenticated`.
- The `transactions` table is only read through `get_my_transactions()` and only written by `transfer_money`.

### Things to tighten before real users
- `get_login_email_by_username` can be called **before** login, so someone could guess usernames to find emails. Rate-limit it or return nothing useful for unknown names.
- A 6-digit PIN is weak against online guessing. The 5-attempt lockout protects transfers; consider similar protection on login.
- Fingerprint login keeps the PIN in SecureStore behind an app-level fingerprint check. A stronger version uses hardware-bound keystore protection (needs a development build, not Expo Go).
- Don't use voice for PIN entry.
- Money is a plain number in our database. For real money, use a licensed payment provider.

---

## 7. Setting up from scratch

1. Create a Supabase project. Put its URL and anon key in the app (`components/lib/supabase.ts`).
2. **Authentication → Providers → Email → turn off "Confirm email".**
3. In **SQL Editor**, run in this order (each script is safe to run again):
   1. The `users` table + `save_signup_profile.sql`
   2. `get_login_email_by_username` (the login lookup function)
   3. `accounts.sql`
   4. The `transactions` table script
   5. `transfers.sql`
   6. `history.sql`
   7. `settings.sql` (`voice.sql` is an older, smaller version of it; running `settings.sql` is enough)
4. Each script ends with `notify pgrst, 'reload schema';`, which makes the API see new functions straight away. If you ever see "Could not find the function ... in the schema cache", run that line.
5. **Testing:** new accounts start at ₦0. Give a test account money in the SQL Editor:
   ```sql
   update public.accounts set balance = 100000 where account_number = '0123456789';
   ```

---

## 8. Which screen uses what

| Screen | Supabase calls |
|---|---|
| Sign up | `auth.signUp`, `save_signup_profile` |
| Link bank | `link_bank_account` |
| Login | `get_login_email_by_username`, `auth.signInWithPassword`, `users.fingerprint_enabled` |
| Home | `users` (username), `accounts` (balance, account number, bank) |
| Profile / Account | `users` (details, theme, voice speed/volume, fingerprint), `accounts`, `auth.signOut` |
| Send money | `lookup_account` |
| Confirm transfer | `transfer_money` |
| Transfer successful / failed | Values passed from the previous screen (no query) |
| Transactions | `get_my_transactions` |
| Voice (all screens) | `users.voice_speed`, `users.voice_volume` |

---

## 9. Still to do
- Real name enquiry and real payments through a provider.
- Speech-to-text (needs a development build; text-to-speech is already in).
- Tighten `get_login_email_by_username` (see Security).
- Add the `transactions` table script to the repo.
