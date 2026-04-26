import { createClient } from '@supabase/supabase-js';

let supabaseClient: any = null;

export const supabase = new Proxy({}, {
  get(target, prop) {
    if (!supabaseClient) {
      const url = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
      
      if (!url || !key) {
        if (prop === 'auth') {
          return new Proxy({}, {
            get(_, authProp) {
              if (authProp === 'onAuthStateChange') {
                return () => {
                  console.error('Supabase credentials missing: onAuthStateChange called');
                  return { data: { subscription: { unsubscribe: () => {} } } };
                };
              }
              if (authProp === 'getSession') {
                return () => {
                  return Promise.resolve({ data: { session: null }, error: null });
                };
              }
              return () => {
                console.error(`Supabase credentials missing: auth.${String(authProp)} called`);
                return Promise.resolve({ data: null, error: new Error('Supabase credentials missing') });
              };
            }
          });
        }
        throw new Error('Supabase URL and Anon Key are required. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.');
      }
      
      let cleanUrl = url.trim();
      
      // Ensure the URL starts with https://
      if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
        cleanUrl = `https://${cleanUrl}`;
      }

      // Remove trailing slash
      if (cleanUrl.endsWith('/')) {
        cleanUrl = cleanUrl.slice(0, -1);
      }
      // Remove /rest/v1 if the user mistakenly included it in the environment variable
      if (cleanUrl.endsWith('/rest/v1')) {
        cleanUrl = cleanUrl.replace('/rest/v1', '');
      }

      supabaseClient = createClient(cleanUrl, key);
      console.log('Supabase client initialized with URL:', cleanUrl);
    }
    return supabaseClient[prop];
  }
}) as any;

export const handleFirestoreError = (error: any) => {
  console.error('Supabase Error:', error);
  // Using the requested error format (adapted for Supabase)
  throw JSON.stringify({
    error: error.message,
    operationType: 'write',
    path: null,
    authInfo: {
      userId: 'unknown',
      email: 'unknown',
      emailVerified: false,
      isAnonymous: true,
      providerInfo: []
    }
  });
};
