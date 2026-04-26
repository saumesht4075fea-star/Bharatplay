import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Mail, Lock, User, Chrome } from 'lucide-react';

const AshokaChakra = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" stroke="currentColor">
    <circle cx="50" cy="50" r="45" strokeWidth="2" />
    <circle cx="50" cy="50" r="8" strokeWidth="2" />
    {[...Array(24)].map((_, i) => (
      <line
        key={i}
        x1="50"
        y1="50"
        x2={50 + 45 * Math.cos((i * 15 * Math.PI) / 180)}
        y2={50 + 45 * Math.sin((i * 15 * Math.PI) / 180)}
        strokeWidth="1.5"
      />
    ))}
    {[...Array(24)].map((_, i) => (
      <circle
        key={`dot-${i}`}
        cx={50 + 42 * Math.cos(((i * 15 + 7.5) * Math.PI) / 180)}
        cy={50 + 42 * Math.sin(((i * 15 + 7.5) * Math.PI) / 180)}
        r="1"
        fill="currentColor"
      />
    ))}
  </svg>
);

export function Auth({ onSuccess }: { onSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) toast.error(error.message);
    else {
      toast.success('Signed in successfully');
      onSuccess();
    }
    setLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    const { data, error } = await supabase.auth.signUp({ 
      email, 
      password,
      options: {
        data: { username }
      }
    });

    if (error) toast.error(error.message);
    else {
      // Create profile automatically in Supabase via trigger or manual insert
      if (data.user) {
        const { error: profileError } = await supabase
          .from('profiles')
          .insert({ id: data.user.id, username });
        
        if (profileError) console.error('Profile creation failed:', profileError);
      }
      toast.success('Verification email sent!');
    }
    setLoading(false);
  };

  return (
    <Card className="w-full max-w-md bg-white border-slate-200 text-slate-900 shadow-2xl rounded-3xl overflow-hidden border-none ring-1 ring-slate-200">
      <CardHeader className="text-center pt-8 pb-4">
        <div className="mx-auto bg-orange-500 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-orange-200">
          <AshokaChakra className="w-8 h-8 text-white stroke-[4]" />
        </div>
        <CardTitle className="text-3xl font-black tracking-tight text-slate-900">BharatPlay</CardTitle>
        <CardDescription className="text-slate-500 font-medium">Join our growing community of creators.</CardDescription>
      </CardHeader>
      <CardContent className="px-8">
        <Tabs defaultValue="login" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-slate-100 p-1 rounded-xl mb-8">
            <TabsTrigger value="login" className="rounded-lg font-bold data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm transition-all h-10">Sign In</TabsTrigger>
            <TabsTrigger value="register" className="rounded-lg font-bold data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm transition-all h-10">Register</TabsTrigger>
          </TabsList>
          
          <TabsContent value="login">
            <form onSubmit={handleSignIn} className="space-y-5">
              <div className="space-y-1.5">
                <div className="relative group">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-orange-600" />
                  <Input 
                    placeholder="email@address.com" 
                    type="email" 
                    className="bg-slate-50 border-slate-100 focus:bg-white focus:ring-4 focus:ring-orange-100 h-14 pl-12 rounded-2xl border-none font-medium transition-all" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="relative group">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-orange-600" />
                  <Input 
                    placeholder="Enter password" 
                    type="password" 
                    className="bg-slate-50 border-slate-100 focus:bg-white focus:ring-4 focus:ring-orange-100 h-14 pl-12 rounded-2xl border-none font-medium transition-all" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
              <Button className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-7 rounded-2xl shadow-xl shadow-orange-600/20 text-lg transition-transform active:scale-[0.98]" type="submit" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="register">
            <form onSubmit={handleSignUp} className="space-y-5">
              <div className="space-y-1.5">
                <div className="relative group">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-orange-600" />
                  <Input 
                    placeholder="Creator Name" 
                    className="bg-slate-50 border-slate-100 focus:bg-white focus:ring-4 focus:ring-orange-100 h-14 pl-12 rounded-2xl border-none font-medium transition-all" 
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="relative group">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-orange-600" />
                  <Input 
                    placeholder="email@address.com" 
                    type="email" 
                    className="bg-slate-50 border-slate-100 focus:bg-white focus:ring-4 focus:ring-orange-100 h-14 pl-12 rounded-2xl border-none font-medium transition-all" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="relative group">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-orange-600" />
                  <Input 
                    placeholder="Create strong password" 
                    type="password" 
                    className="bg-slate-50 border-slate-100 focus:bg-white focus:ring-4 focus:ring-orange-100 h-14 pl-12 rounded-2xl border-none font-medium transition-all" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
              <Button className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-7 rounded-2xl shadow-xl shadow-orange-600/20 text-lg transition-transform active:scale-[0.98]" type="submit" disabled={loading}>
                {loading ? 'Creating account...' : 'Create Account'}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
      <CardFooter className="flex flex-col gap-6 px-8 pb-10 pt-4">
        <div className="flex items-center w-full gap-4">
          <div className="flex-1 border-t border-slate-100"></div>
          <span className="text-[10px] text-slate-400 font-black uppercase tracking-[0.3em]">Sign in with</span>
          <div className="flex-1 border-t border-slate-100"></div>
        </div>
        <Button variant="outline" className="w-full border-slate-200 bg-white hover:bg-slate-50 font-bold py-7 rounded-2xl text-slate-600 transition-all">
          <Chrome className="mr-3 h-5 w-5 text-orange-500" /> Continue with Google
        </Button>
      </CardFooter>
    </Card>
  );
}
