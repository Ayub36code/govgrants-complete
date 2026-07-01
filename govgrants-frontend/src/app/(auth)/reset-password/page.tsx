// src/app/(auth)/reset-password/page.tsx
'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { Lock, Eye, EyeOff, Building2, CheckCircle } from 'lucide-react';

const schema = z.object({
  password: z.string().min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/, 'Must include upper, lower, number, special char'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

export default function ResetPasswordPage() {
  const [showPw, setShowPw] = useState(false);
  const [done, setDone] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  });

  const onSubmit = async () => {
    await new Promise(r => setTimeout(r, 800));
    setDone(true);
  };

  return (
    <motion.div initial={{opacity:0,y:20}} animate={{opacity:1,y:0}}
      className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gov-700 mb-4">
          <Building2 className="w-7 h-7 text-white"/>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Set New Password</h1>
        <p className="text-gray-500 mt-1 text-sm">Choose a strong password</p>
      </div>

      {done ? (
        <div className="text-center py-4">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3"/>
          <h2 className="font-semibold text-gray-900 dark:text-white">Password updated!</h2>
          <Link href="/login" className="mt-4 inline-block px-4 py-2 bg-gov-700 text-white rounded-lg text-sm font-medium hover:bg-gov-800">
            Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {(['password','confirmPassword'] as const).map(field => (
            <div key={field}>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                {field==='password'?'New Password':'Confirm Password'}
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"/>
                <input {...register(field)} type={showPw?'text':'password'} placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm outline-none focus:ring-2 focus:ring-gov-500"/>
                {field==='password' && (
                  <button type="button" onClick={()=>setShowPw(s=>!s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                    {showPw?<EyeOff className="w-4 h-4"/>:<Eye className="w-4 h-4"/>}
                  </button>
                )}
              </div>
              {errors[field] && <p className="text-xs text-red-500 mt-1">{String(errors[field]?.message)}</p>}
            </div>
          ))}
          <button type="submit" disabled={isSubmitting}
            className="w-full py-2.5 bg-gov-700 text-white font-semibold rounded-lg text-sm hover:bg-gov-800 disabled:opacity-60">
            {isSubmitting?'Updating…':'Update Password'}
          </button>
        </form>
      )}
    </motion.div>
  );
}
