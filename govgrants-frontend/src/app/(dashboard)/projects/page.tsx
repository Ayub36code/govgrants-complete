// src/app/(dashboard)/projects/page.tsx
'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { projectsService } from '@/services/api.service';
import { motion } from 'framer-motion';
import { MapPin, Image, FileText, CheckCircle, AlertTriangle, Camera, Search, Upload } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/badge';
import { formatCurrency, formatDate, formatRelative } from '@/lib/utils';
import { usePermissions } from '@/hooks/use-auth';
import toast from 'react-hot-toast';

export default function ProjectsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [evidenceForm, setEvidenceForm] = useState({ title: '', description: '', fileUrl: '', fileType: 'image', fileSize: 0, mimeType: 'image/jpeg', latitude: '', longitude: '' });
  const qc = useQueryClient();
  const perms = usePermissions();

  const { data, isLoading } = useQuery({
    queryKey: ['projects', search, statusFilter],
    queryFn: () => projectsService.list({ search, status: statusFilter || undefined, limit: 30 }),
  });

  const { data: inactive } = useQuery({
    queryKey: ['projects', 'inactive'],
    queryFn: () => projectsService.inactive(30),
    enabled: !perms.isGroupMember,
  });

  const evidenceMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => projectsService.uploadEvidence(id, data),
    onSuccess: () => { toast.success('Evidence uploaded'); qc.invalidateQueries({ queryKey: ['projects'] }); setShowEvidenceModal(false); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Upload failed'),
  });

  const completionMutation = useMutation({
    mutationFn: ({ id, pct }: { id: string; pct: number }) => projectsService.updateCompletion(id, pct),
    onSuccess: () => { toast.success('Progress updated'); qc.invalidateQueries({ queryKey: ['projects'] }); },
  });

  const verifyEvidenceMutation = useMutation({
    mutationFn: projectsService.verifyEvidence,
    onSuccess: () => { toast.success('Evidence verified'); qc.invalidateQueries({ queryKey: ['projects'] }); },
  });

  const projects = data?.data ?? [];

  const statusColors: Record<string, string> = {
    NOT_STARTED: 'bg-gray-100 text-gray-600', IN_PROGRESS: 'bg-blue-100 text-blue-700',
    ON_HOLD: 'bg-yellow-100 text-yellow-700', COMPLETED: 'bg-green-100 text-green-700',
    OVERDUE: 'bg-red-100 text-red-700', CANCELLED: 'bg-gray-100 text-gray-500',
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900 dark:text-white">Project Monitoring</h1>

      {/* Inactive alert */}
      {(inactive?.length ?? 0) > 0 && (
        <div className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-orange-500 flex-shrink-0" />
          <p className="text-sm text-orange-800 dark:text-orange-300">
            <span className="font-semibold">{inactive?.length} inactive project{inactive?.length !== 1 ? 's' : ''}</span> — no activity in 30+ days
          </p>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search projects…"
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-gov-500" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm outline-none">
          <option value="">All Statuses</option>
          {['NOT_STARTED','IN_PROGRESS','ON_HOLD','COMPLETED','OVERDUE','CANCELLED'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {/* Projects grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {isLoading ? Array.from({length:4}).map((_,i)=>(
          <div key={i} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 space-y-3 animate-pulse">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3"/>
            <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2"/>
            <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded"/>
          </div>
        )) : projects.map((p: any) => (
          <motion.div key={p.id} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}
            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1 mr-3">
                <h3 className="font-semibold text-gray-900 dark:text-white">{p.title}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{p.application?.group?.name} · {p.application?.grant?.title}</p>
              </div>
              <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${statusColors[p.status] ?? 'bg-gray-100'}`}>
                {p.status.replace(/_/g,' ')}
              </span>
            </div>

            {/* Completion */}
            <div className="mb-4">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>Completion</span><span>{p.completionPct}%</span>
              </div>
              <ProgressBar value={p.completionPct} showLabel={false} />
            </div>

            {/* Budget */}
            <div className="grid grid-cols-2 gap-3 text-xs text-gray-500 mb-4">
              <div><span className="block text-gray-400">Budget</span><span className="font-medium text-gray-700 dark:text-gray-300">{formatCurrency(p.totalBudget)}</span></div>
              <div><span className="block text-gray-400">Spent</span><span className="font-medium text-gray-700 dark:text-gray-300">{formatCurrency(p.spentAmount)}</span></div>
              {p.expectedEndDate && <div><span className="block text-gray-400">End Date</span><span className="font-medium text-gray-700 dark:text-gray-300">{formatDate(p.expectedEndDate)}</span></div>}
              <div><span className="block text-gray-400">Milestones</span><span className="font-medium text-gray-700 dark:text-gray-300">{p._count?.milestones ?? 0}</span></div>
            </div>

            {/* GPS indicator */}
            {p.latitude && p.longitude && (
              <div className="flex items-center gap-1.5 text-xs text-gov-600 mb-3">
                <MapPin className="w-3.5 h-3.5" />
                <span>{p.latitude.toFixed(4)}, {p.longitude.toFixed(4)}</span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex gap-2 text-xs text-gray-400">
                <span className="flex items-center gap-1"><Camera className="w-3 h-3"/>{p._count?.evidence ?? 0} evidence</span>
              </div>
              <div className="flex gap-2">
                {perms.canUploadEvidence && (
                  <button onClick={() => { setSelectedProject(p); setShowEvidenceModal(true); }}
                    className="flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-600 text-xs font-medium rounded-md hover:bg-blue-100">
                    <Upload className="w-3 h-3"/> Evidence
                  </button>
                )}
                {perms.canUploadEvidence && (
                  <div className="flex items-center gap-1">
                    <input type="number" min="0" max="100" defaultValue={p.completionPct}
                      onBlur={(e) => completionMutation.mutate({ id: p.id, pct: Number(e.target.value) })}
                      className="w-14 px-2 py-1 border border-gray-300 dark:border-gray-700 rounded text-xs text-center bg-white dark:bg-gray-800 outline-none" />
                    <span className="text-xs text-gray-400">%</span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {!isLoading && projects.length === 0 && (
        <div className="py-16 text-center text-gray-400 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800">
          <MapPin className="w-10 h-10 mx-auto mb-3 opacity-40"/>
          <p className="font-medium">No projects found</p>
        </div>
      )}

      {/* Evidence upload modal */}
      {showEvidenceModal && selectedProject && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Upload Evidence</h2>
            <p className="text-sm text-gray-500 mb-4">Project: <span className="font-medium">{selectedProject.title}</span></p>
            <div className="space-y-3">
              <input value={evidenceForm.title} onChange={(e)=>setEvidenceForm({...evidenceForm,title:e.target.value})}
                placeholder="Evidence title *" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 outline-none focus:ring-2 focus:ring-gov-500"/>
              <input value={evidenceForm.fileUrl} onChange={(e)=>setEvidenceForm({...evidenceForm,fileUrl:e.target.value})}
                placeholder="File URL (from your storage service) *" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 outline-none focus:ring-2 focus:ring-gov-500"/>
              <div className="grid grid-cols-2 gap-3">
                <input value={evidenceForm.latitude} onChange={(e)=>setEvidenceForm({...evidenceForm,latitude:e.target.value})}
                  placeholder="Latitude (GPS)" className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 outline-none"/>
                <input value={evidenceForm.longitude} onChange={(e)=>setEvidenceForm({...evidenceForm,longitude:e.target.value})}
                  placeholder="Longitude (GPS)" className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 outline-none"/>
              </div>
            </div>
            <div className="flex gap-3 justify-end mt-5">
              <button onClick={()=>setShowEvidenceModal(false)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm">Cancel</button>
              <button onClick={()=>evidenceMutation.mutate({id:selectedProject.id,data:{...evidenceForm,latitude:evidenceForm.latitude?Number(evidenceForm.latitude):undefined,longitude:evidenceForm.longitude?Number(evidenceForm.longitude):undefined,fileSize:0,mimeType:'image/jpeg',fileType:'image'}})}
                disabled={!evidenceForm.title||!evidenceForm.fileUrl||evidenceMutation.isPending}
                className="px-4 py-2 bg-gov-700 text-white text-sm font-medium rounded-lg disabled:opacity-50">
                {evidenceMutation.isPending?'Uploading…':'Upload'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
