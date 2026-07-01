// src/app/(dashboard)/settings/page.tsx
'use client';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth.store';
import { authService } from '@/services/auth.service';
import { useTheme } from 'next-themes';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { User, Lock, Bell, Palette, Shield, Eye, EyeOff } from 'lucide-react';
import { getInitials, getUserRoles } from '@/lib/utils';
import toast from 'react-hot-toast';

const pwSchema = z.object({
  currentPassword: z.string().min(1,'Required'),
  newPassword: z.string().min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,'Must include upper, lower, number, special char'),
  confirmPassword: z.string(),
}).refine(d=>d.newPassword===d.confirmPassword,{message:'Passwords do not match',path:['confirmPassword']});

type PwForm = z.infer<typeof pwSchema>;

export default function SettingsPage() {
  const [tab, setTab] = useState<'profile'|'security'|'notifications'|'appearance'>('profile');
  const [showPw, setShowPw] = useState(false);
  const { user } = useAuthStore();
  const { theme, setTheme } = useTheme();

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<PwForm>({
    resolver: zodResolver(pwSchema),
  });

  const pwMutation = useMutation({
    mutationFn: (d: PwForm) => authService.changePassword(d.currentPassword, d.newPassword),
    onSuccess: () => { toast.success('Password changed — please login again'); reset(); },
    onError: (e:any) => toast.error(e.response?.data?.message||'Failed'),
  });

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Palette },
  ] as const;

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-xl font-bold text-gray-900 dark:text-white">Settings</h1>

      {/* Tab navigation */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg w-fit">
        {tabs.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${tab===t.id?'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm':'text-gray-500 hover:text-gray-700'}`}>
            <t.icon className="w-3.5 h-3.5"/>{t.label}
          </button>
        ))}
      </div>

      {/* Profile */}
      {tab === 'profile' && user && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-gov-600 flex items-center justify-center text-white text-xl font-bold">
              {getInitials(user.firstName, user.lastName)}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{user.firstName} {user.lastName}</h2>
              <p className="text-gray-500 text-sm">{user.email}</p>
              <div className="flex gap-1.5 mt-1.5">
                {getUserRoles(user).map(r=>(
                  <span key={r} className="px-2 py-0.5 rounded-full text-xs font-medium bg-gov-50 text-gov-700 dark:bg-gov-950/30 dark:text-gov-300">
                    {r.replace(/_/g,' ')}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { label: 'First Name', value: user.firstName },
              { label: 'Last Name', value: user.lastName },
              { label: 'Email', value: user.email },
              { label: 'Phone', value: user.phone ?? '—' },
              { label: 'National ID', value: user.nationalId ?? '—' },
              { label: 'Account Status', value: user.status },
            ].map(({ label, value }) => (
              <div key={label}>
                <label className="block text-xs font-medium text-gray-500 mb-1">{label}</label>
                <p className="text-sm text-gray-900 dark:text-white font-medium">{value}</p>
              </div>
            ))}
          </div>

          {user.groupMembership && (
            <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-800">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Group Membership</h3>
              <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <span className="text-sm font-medium text-gray-900 dark:text-white">{user.groupMembership.group.name}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${user.groupMembership.group.status==='ACTIVE'?'bg-green-50 text-green-700':'bg-gray-100 text-gray-600'}`}>
                  {user.groupMembership.group.status}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Security */}
      {tab === 'security' && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-5 flex items-center gap-2">
            <Lock className="w-4 h-4"/> Change Password
          </h2>
          <form onSubmit={handleSubmit((d)=>pwMutation.mutate(d))} className="space-y-4">
            {([
              { name: 'currentPassword' as const, label: 'Current Password' },
              { name: 'newPassword' as const, label: 'New Password' },
              { name: 'confirmPassword' as const, label: 'Confirm New Password' },
            ]).map(field=>(
              <div key={field.name}>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{field.label}</label>
                <div className="relative">
                  <input {...register(field.name)} type={showPw?'text':'password'}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 outline-none focus:ring-2 focus:ring-gov-500 pr-10"/>
                  <button type="button" onClick={()=>setShowPw(s=>!s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                    {showPw?<EyeOff className="w-4 h-4"/>:<Eye className="w-4 h-4"/>}
                  </button>
                </div>
                {errors[field.name] && <p className="text-xs text-red-500 mt-1">{errors[field.name]?.message}</p>}
              </div>
            ))}
            <button type="submit" disabled={isSubmitting||pwMutation.isPending}
              className="px-4 py-2.5 bg-gov-700 text-white text-sm font-medium rounded-lg hover:bg-gov-800 disabled:opacity-50">
              {pwMutation.isPending?'Updating…':'Update Password'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-800">
            <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
              <Shield className="w-4 h-4"/> Security Info
            </h3>
            <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
              <div className="flex justify-between"><span>Last login</span><span className="font-medium">{user?.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'N/A'}</span></div>
              <div className="flex justify-between"><span>Fraud risk level</span><span className={`font-medium ${user?.fraudRiskLevel==='LOW'?'text-green-600':user?.fraudRiskLevel==='HIGH'?'text-red-500':'text-yellow-600'}`}>{user?.fraudRiskLevel??'LOW'}</span></div>
              <div className="flex justify-between"><span>Account status</span><span className={`font-medium ${user?.status==='ACTIVE'?'text-green-600':'text-orange-500'}`}>{user?.status}</span></div>
            </div>
          </div>
        </div>
      )}

      {/* Notifications preferences */}
      {tab === 'notifications' && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-5">Notification Preferences</h2>
          <div className="space-y-4">
            {[
              { label: 'Email notifications', desc: 'Receive withdrawal tokens and alerts via email', checked: true },
              { label: 'In-app notifications', desc: 'Show notification bell in dashboard', checked: true },
              { label: 'Withdrawal approval alerts', desc: 'Get notified when your approval is required', checked: true },
              { label: 'Project updates', desc: 'Get notified when project milestones are updated', checked: false },
              { label: 'Grant announcements', desc: 'Be notified of new grant programs', checked: true },
            ].map(n=>(
              <div key={n.label} className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{n.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{n.desc}</p>
                </div>
                <button className={`relative inline-flex w-10 h-5 rounded-full transition-colors ${n.checked?'bg-gov-600':'bg-gray-300 dark:bg-gray-600'}`}>
                  <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${n.checked?'left-5':'left-0.5'}`}/>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Appearance */}
      {tab === 'appearance' && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-5">Appearance</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Theme</label>
            <div className="grid grid-cols-3 gap-3">
              {(['light','dark','system'] as const).map(t=>(
                <button key={t} onClick={()=>setTheme(t)}
                  className={`p-4 rounded-xl border-2 text-sm font-medium capitalize transition-all ${theme===t?'border-gov-500 text-gov-700 bg-gov-50 dark:bg-gov-950/20':'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300'}`}>
                  <div className={`w-10 h-6 rounded-md mx-auto mb-2 ${t==='light'?'bg-white border border-gray-300':t==='dark'?'bg-gray-800':'bg-gradient-to-r from-white to-gray-800'}`}/>
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
