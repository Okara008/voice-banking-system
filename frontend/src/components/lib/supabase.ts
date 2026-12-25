// import 'react-native-url-polyfill/auto';
// import { createClient } from '@supabase/supabase-js';
// import 'expo-sqlite/localStorage/install';

// const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
// const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

// export const supabase = createClient(
//   supabaseUrl,
//   supabaseKey,
//   {
//     auth: {
//       storage: localStorage,
//       autoRefreshToken: true,
//       persistSession: true,
//       detectSessionInUrl: false,
//     },
//   }
// );

import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
// import "expo-sqlite/localStorage/install";
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const supabase = createClient(supabaseUrl, supabaseKey, {
	auth: {
		storage: AsyncStorage,
		autoRefreshToken: true,
		persistSession: true,
		detectSessionInUrl: false,
	},
});
