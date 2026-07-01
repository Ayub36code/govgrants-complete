// src/app/(dashboard)/audit/page.tsx
'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { auditService } from '@/services/api.service';
import { Shield, Search, Filter } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { TableSkeleton } from '@/components/ui/badge';

const ACTION_COLORS: Record<string,string> = {
  CREATE:'bg-green-50 text-green-700', UPDATE:'bg-blue-50 text-blue-700',
  DELETE:'bg-red-50 text-red-700', LOGIN:'bg-gray-50 text-gray-600',
  LOGOUT:'bg-gray-50 text-gray-500', APPROVE:'bg-green-50 text-green-700',
  REJECT:'bg-red-50 text-red-700', DISBURSE:'bg-purple-50 text-purple-700',
  WITHDRAW:'bg-orange-50 text-orange-700', BLOCK:'bg-red-50 text-red-700',
  VERIFY:'bg-teal-50 text-teal-700', FLAG:'bg-orange-50 text-orange-700',
};

export default function AuditPage() {
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['audit', entityType, action, page],
    queryFn: () => auditService.list({ entityType: entityType||undefined, action: action||undefined, page, limit: 50 }),
  });

  const logs = data?.data ?? [];
  const meta = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="w-6 h-6 text-gov-600"/>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Audit Logs</h1>
          <p className="text-sm text-gray-500">Immutable record of all system actions</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select value={entityType} onChange={(e)=>setEntityType(e.target.value)}
          className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm outline-none">
          <option value="">All Entity Types</option>
          {['User','Group','Grant','Application','Project','Milestone','WithdrawalRequest','Approval','Wallet','Category'].map(e=>(
            <option key={e}>{e}</option>
          ))}
        </select>
        <select value={action} onChange={(e)=>setAction(e.target.value)}
          className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm outline-none">
          <option value="">All Actions</option>
          {['CREATE','UPDATE','DELETE','LOGIN','LOGOUT','APPROVE','REJECT','DISBURSE','WITHDRAW','BLOCK','VERIFY','FLAG'].map(a=>(
            <option key={a}>{a}</option>
          ))}
        </select>
        <button onClick={()=>{setEntityType('');setAction('');setPage(1);}}
          className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
          Clear
        </button>
        <span className="ml-auto text-sm text-gray-500 self-center">{data?.total ?? 0} total records</span>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {isLoading ? <div className="p-5"><TableSkeleton rows={10} cols={6}/></div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800">
                  {['Time','User','Action','Entity','Details','IP'].map(h=>(
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {logs.map((log:any) => (
                  <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 text-xs">
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                    <td className="px-4 py-3">
                      {log.user ? (
                        <span className="font-medium text-gray-900 dark:text-white">{log.user.firstName} {log.user.lastName}</span>
                      ) : <span className="text-gray-400">System</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ACTION_COLORS[log.action]??'bg-gray-50 text-gray-600'}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                      <span className="font-medium">{log.entityType}</span>
                      {log.entityId && <span className="text-gray-400 ml-1 font-mono">{log.entityId.slice(0,8)}…</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-500 max-w-xs truncate">
                      {log.newValues ? JSON.stringify(log.newValues).slice(0,60)+'…' : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-400 font-mono">{log.ipAddress??'—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && logs.length === 0 && (
          <div className="py-12 text-center text-gray-400">
            <Shield className="w-10 h-10 mx-auto mb-3 opacity-40"/>
            <p>No audit logs found</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {(data?.totalPages ?? 0) > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-500">Page {page} of {data?.totalPages}</span>
          <div className="flex gap-2">
            <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1}
              className="px-3 py-1.5 border border-gray-300 dark:border-gray-700 rounded-lg text-sm disabled:opacity-40">← Prev</button>
            <button onClick={()=>setPage(p=>p+1)} disabled={page>==(data?.totalPages??1)}
              className="px-3 py-1.5 border border-gray-300 dark:border-gray-700 rounded-lg text-sm disabled:opacity-40">Next →</button>
          </div>
        </div>
      )}
    </div>
  );
}
