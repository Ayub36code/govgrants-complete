// src/app/(auth)/forgot-password/page.tsx
'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { Mail, ArrowLeft, Building2, CheckCircle } from 'lucide-react';

const schema = z.object({ email: z.string().email('Invalid email') });

export default function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: any) => {
    // In production, call your password reset API endpoint
    await new Promise(r => setTimeout(r, 1000));
    setSubmitted(true);
  };

  return (
    <motion.div initial={{opacity:0,y:20}} animate={{opacity:1,y:0}}
      className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gov-700 mb-4">
          <Building2 className="w-7 h-7 text-white"/>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reset Password</h1>
        <p className="text-gray-500 mt-1 text-sm">Enter your email to receive a reset link</p>
      </div>

      {submitted ? (
        <div className="text-center py-4">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3"/>
          <h2 className="font-semibold text-gray-900 dark:text-white">Check your email</h2>
          <p className="text-sm text-gray-500 mt-1">If an account exists, a reset link has been sent.</p>
          <Link href="/login" className="mt-4 inline-flex items-center gap-2 text-sm text-gov-600 hover:underline">
            <ArrowLeft className="w-4 h-4"/> Back to login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"/>
              <input {...register('email')} type="email" placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm outline-none focus:ring-2 focus:ring-gov-500"/>
            </div>
            {errors.email && <p className="text-xs text-red-500 mt-1">{String(errors.email.message)}</p>}
          </div>
          <button type="submit" disabled={isSubmitting}
            className="w-full py-2.5 bg-gov-700 text-white font-semibold rounded-lg text-sm hover:bg-gov-800 disabled:opacity-60 flex items-center justify-center gap-2">
            {isSubmitting?<><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"/>Sending…</>:'Send Reset Link'}
          </button>
          <Link href="/login" className="flex items-center justify-center gap-2 text-sm text-gray-500 hover:text-gray-700 mt-2">
            <ArrowLeft className="w-4 h-4"/> Back to login
          </Link>
        </form>
      )}
    </motion.div>
  );
}
