import React, { useEffect, useState } from 'react'
import { useStore } from '../store/useStore'
import {
  Calendar, MessageCircle, BarChart3, AlertCircle, RefreshCw,
  ThumbsUp, HelpCircle, Users, Award, Smile,
  Activity, TrendingDown, Layers, PieChart as PieIcon, ShieldAlert
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts'

export const AnalyticsDashboard: React.FC = () => {
  const {
    analytics,
    analyticsLoading,
    dateRange,
    setDateRange,
    fetchAnalytics,
    demographics,
    demographicsLoading,
    fetchDemographics
  } = useStore()

  const [activeTab, setActiveTab] = useState<'telemetry' | 'demographics' | 'satisfaction'>('telemetry')

  useEffect(() => {
    fetchAnalytics()
    fetchDemographics()
  }, [])

  const handleForceSync = () => {
    fetchAnalytics()
    fetchDemographics()
  }

  // Loading Skeletons
  const isLoading = (activeTab === 'telemetry' && analyticsLoading && !analytics) ||
    ((activeTab === 'demographics' || activeTab === 'satisfaction') && demographicsLoading && !demographics);

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col gap-6 animate-pulse p-4">
        <div className="h-10 w-48 bg-zinc-900 border border-zinc-800 rounded-xl"></div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-zinc-900 border border-zinc-800 rounded-2xl"></div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
          <div className="h-[300px] bg-zinc-900 border border-zinc-800 rounded-2xl"></div>
          <div className="h-[300px] bg-zinc-900 border border-zinc-800 rounded-2xl"></div>
        </div>
      </div>
    )
  }

  // --- TAB 1: Q&A Telemetry Data Formatting ---
  const qnaMetrics = analytics?.metrics || {
    total_queries: 0,
    success_rate: 0,
    policy_gaps_rate: 0,
    most_active_day: 'None'
  }

  const qnaBarData = analytics?.top_questions?.map(item => ({
    name: item.question.length > 25 ? item.question.substring(0, 25) + '...' : item.question,
    Queries: item.count,
    original: item.question
  })) || []

  const feedbackData = [
    { name: 'Positive', value: analytics?.feedback_distribution?.positive || 0, color: '#ffffff' },
    { name: 'Negative', value: analytics?.feedback_distribution?.negative || 0, color: '#52525b' }
  ].filter(d => d.value > 0)

  // --- TAB 2: Employee Demographics Data Formatting ---
  const demoMetrics = demographics?.metrics || {
    total_employees: 0,
    attrition_rate: 0,
    average_age: 0,
    average_tenure: 0
  }

  // Pie chart department distribution
  const deptPieColors = ['#ffffff', '#a1a1aa', '#52525b']
  const deptPieData = demographics?.department_distribution?.map((d, index) => ({
    name: d.department,
    value: d.count,
    attrition: d.attrition,
    attritionRate: d.attrition_rate,
    color: deptPieColors[index % deptPieColors.length]
  })) || []

  // Compensation salary slabs stacked bar data
  const salarySlabData = demographics?.compensation_trends?.map(t => ({
    name: t.department === 'Research & Development' ? 'R&D' : t.department,
    'Upto 5k': t.slabs['Upto 5k'] || 0,
    '5k-10k': t.slabs['5k-10k'] || 0,
    '10k-15k': t.slabs['10k-15k'] || 0,
    '15k+': t.slabs['15k+'] || 0
  })) || []

  // --- TAB 3: Satisfaction & Engagement Data Formatting ---
  const satIndexData = demographics ? [
    { name: 'Job Sat.', Rating: demographics.satisfaction_indices.job_satisfaction, color: '#ffffff' },
    { name: 'Environment', Rating: demographics.satisfaction_indices.environment_satisfaction, color: '#e4e4e7' },
    { name: 'Relationship', Rating: demographics.satisfaction_indices.relationship_satisfaction, color: '#a1a1aa' },
    { name: 'Work Life', Rating: demographics.satisfaction_indices.work_life_balance, color: '#71717a' }
  ] : []

  const overtimeAttritionData = demographics?.attrition_by_overtime || []

  return (
    <div className="flex flex-col gap-6 w-full pb-10">

      {/* Header Panel with Sub-navigation Tabs */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-zinc-100" />
            Organizational Health Dashboard
          </h2>
          <p className="text-zinc-400 text-sm mt-1">
            Automated workforce telemetries derived from HR policies and employee databases.
          </p>
        </div>

        {/* Dynamic Tab Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-zinc-950 border border-zinc-800 p-1">
            <button
              onClick={() => setActiveTab('telemetry')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === 'telemetry'
                  ? 'bg-zinc-100 border border-zinc-200 text-zinc-900 shadow-md'
                  : 'text-zinc-400 hover:text-zinc-100'
                }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Q&A Telemetry
            </button>
            <button
              onClick={() => setActiveTab('demographics')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === 'demographics'
                  ? 'bg-zinc-100 border border-zinc-200 text-zinc-900 shadow-md'
                  : 'text-zinc-400 hover:text-zinc-100'
                }`}
            >
              <Users className="w-3.5 h-3.5" />
              Company Demographics
            </button>
            <button
              onClick={() => setActiveTab('satisfaction')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === 'satisfaction'
                  ? 'bg-zinc-100 border border-zinc-200 text-zinc-900 shadow-md'
                  : 'text-zinc-400 hover:text-zinc-100'
                }`}
            >
              <Smile className="w-3.5 h-3.5" />
              Engagement & Retention
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'telemetry' && (
              <div className="inline-flex rounded-xl bg-zinc-950 border border-zinc-800 p-1">
                {(['7', '30', 'all'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setDateRange(r)}
                    className={`px-3 py-1.5 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer ${dateRange === r
                        ? 'bg-zinc-850 text-white border border-zinc-700'
                        : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                  >
                    {r === 'all' ? 'All-Time' : `${r}d`}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={handleForceSync}
              className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 active:scale-95 transition-all cursor-pointer"
              title="Force Sync Analytics"
            >
              <RefreshCw className={`w-4 h-4 ${(analyticsLoading || demographicsLoading) ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* --- CONTENT BLOCK 1: Q&A TELEMETRY TAB --- */}
      {activeTab === 'telemetry' && (
        <div className="flex flex-col gap-6 animate-fadeIn">
          {/* KPI Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Total Questions</span>
                <span className="text-2xl font-black text-white mt-1">{qnaMetrics.total_queries}</span>
                <span className="text-[10px] text-zinc-400 font-medium mt-1">Active user questions</span>
              </div>
              <div className="p-3.5 bg-zinc-950 border border-zinc-800 text-zinc-100 rounded-2xl">
                <MessageCircle className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">RAG Success Rate</span>
                <span className="text-2xl font-black text-emerald-400 mt-1">{qnaMetrics.success_rate}%</span>
                <span className="text-[10px] text-emerald-500/80 font-semibold mt-1">Resolved without fallback</span>
              </div>
              <div className="p-3.5 bg-zinc-950 border border-emerald-800 text-emerald-400 rounded-2xl">
                <ThumbsUp className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Policy Gaps</span>
                <span className="text-2xl font-black text-rose-400 mt-1">{qnaMetrics.policy_gaps_rate}%</span>
                <span className="text-[10px] text-rose-500/80 font-semibold mt-1">Require document index</span>
              </div>
              <div className="p-3.5 bg-zinc-950 border border-rose-800 text-rose-400 rounded-2xl">
                <AlertCircle className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Most Active Day</span>
                <span className="text-2xl font-black text-white mt-1">{qnaMetrics.most_active_day}</span>
                <span className="text-[10px] text-zinc-400 font-medium mt-1">Weekly peak traffic</span>
              </div>
              <div className="p-3.5 bg-zinc-950 border border-zinc-800 text-zinc-100 rounded-2xl">
                <Calendar className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 lg:col-span-2 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-zinc-100" />
                  Top Ask Frequency
                </h3>
                <span className="text-[10px] text-zinc-400 font-bold uppercase">Popular Topics</span>
              </div>
              <div className="h-[250px] w-full">
                {qnaBarData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-zinc-500 text-xs font-semibold">
                    Insufficient query logs to compute metrics.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={qnaBarData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <XAxis dataKey="name" stroke="#71717a" fontSize={9} tickLine={false} />
                      <YAxis stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{ background: '#09090b', borderColor: '#27272a', borderRadius: '8px' }}
                        labelStyle={{ color: '#fff', fontSize: '11px', fontWeight: 'bold' }}
                        itemStyle={{ color: '#fff', fontSize: '11px', fontWeight: 'bold' }}
                      />
                      <Bar dataKey="Queries" fill="#ffffff" radius={[4, 4, 0, 0]}>
                        {qnaBarData.map((_, idx) => (
                          <Cell key={`cell-${idx}`} fill={idx % 2 === 0 ? '#ffffff' : '#a1a1aa'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-zinc-100" />
                  User Helpfulness Rating
                </h3>
                <span className="text-[10px] text-zinc-400 font-bold uppercase">Upvotes Ratio</span>
              </div>
              <div className="h-[250px] w-full flex flex-col items-center justify-center">
                {feedbackData.length === 0 ? (
                  <div className="text-zinc-500 text-xs font-semibold text-center p-4">
                    No helpfulness reviews recorded.
                  </div>
                ) : (
                  <div className="w-full h-full relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={feedbackData}
                          cx="50%"
                          cy="45%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {feedbackData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ background: '#09090b', borderColor: '#27272a', borderRadius: '8px' }}
                          itemStyle={{ fontSize: '11px', fontWeight: 'bold' }}
                        />
                        <Legend verticalAlign="bottom" height={36} iconType="circle" />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Policy Gaps Table */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400" />
                  Identified Policy Gaps (Needs Documentation)
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Queries the AI was unable to resolve from existing uploaded policy handbooks.
                </p>
              </div>
              <span className="text-[10px] text-rose-400 bg-zinc-950 border border-rose-800 px-2.5 py-0.5 rounded-full font-bold">
                Knowledge Deficit
              </span>
            </div>

            {!analytics?.policy_gaps || analytics.policy_gaps.length === 0 ? (
              <div className="px-5 py-10 text-center text-zinc-500 text-xs font-semibold">
                🎉 Awesome! No unresolved policy gaps found.
              </div>
            ) : (
              <div className="overflow-x-auto text-left">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[10px] font-bold text-zinc-400 uppercase tracking-wider bg-zinc-950">
                      <th className="px-5 py-3">User's Question</th>
                      <th className="px-5 py-3">Gap Type Tag</th>
                      <th className="px-5 py-3">Admin Recommendation Comment</th>
                      <th className="px-5 py-3 text-right">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800 text-xs text-zinc-200">
                    {analytics.policy_gaps.map((gap) => (
                      <tr key={gap.id} className="hover:bg-zinc-950 transition-colors">
                        <td className="px-5 py-3.5 font-semibold text-zinc-100 max-w-[250px] truncate" title={gap.question}>
                          {gap.question}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${gap.category === 'wrong_answer'
                              ? 'bg-zinc-950 border-rose-800 text-rose-400'
                              : gap.category === 'incomplete'
                                ? 'bg-zinc-950 border-amber-800 text-amber-400'
                                : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                            }`}>
                            {gap.category.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-zinc-300 italic max-w-[200px] truncate" title={gap.feedback || 'Index document'}>
                          {gap.feedback || 'Recommend indexing dedicated policy booklet'}
                        </td>
                        <td className="px-5 py-3.5 text-zinc-400 text-right font-medium">
                          {new Date(gap.timestamp).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- CONTENT BLOCK 2: COMPANY DEMOGRAPHICS TAB --- */}
      {activeTab === 'demographics' && (
        <div className="flex flex-col gap-6 animate-fadeIn">
          {/* Demographic KPI cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Total Headcount</span>
                <span className="text-2xl font-black text-white mt-1">
                  {demoMetrics.total_employees.toLocaleString()}
                </span>
                <span className="text-[10px] text-zinc-400 font-medium mt-1">Active staff in dataset</span>
              </div>
              <div className="p-3.5 bg-zinc-950 border border-zinc-800 text-zinc-100 rounded-2xl">
                <Users className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Attrition Rate</span>
                <span className="text-2xl font-black text-rose-400 mt-1">
                  {demoMetrics.attrition_rate}%
                </span>
                <span className="text-[10px] text-rose-500/80 font-semibold mt-1">Annualized attrition</span>
              </div>
              <div className="p-3.5 bg-zinc-950 border border-rose-800 text-rose-400 rounded-2xl">
                <TrendingDown className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Average Age</span>
                <span className="text-2xl font-black text-emerald-400 mt-1">
                  {demoMetrics.average_age} yrs
                </span>
                <span className="text-[10px] text-emerald-500/80 font-semibold mt-1">Sustained mature cohort</span>
              </div>
              <div className="p-3.5 bg-zinc-950 border border-emerald-800 text-emerald-400 rounded-2xl">
                <Smile className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Average Tenure</span>
                <span className="text-2xl font-black text-white mt-1">
                  {demoMetrics.average_tenure} yrs
                </span>
                <span className="text-[10px] text-zinc-400 font-medium mt-1">Loyalty average rate</span>
              </div>
              <div className="p-3.5 bg-zinc-950 border border-zinc-800 text-zinc-100 rounded-2xl">
                <Award className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Demographics Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Department Headcount distribution donut chart */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <PieIcon className="w-4 h-4 text-zinc-100" />
                  Staff Distribution
                </h3>
                <span className="text-[10px] text-zinc-400 font-bold uppercase">By Dept</span>
              </div>
              <div className="h-[250px] w-full flex flex-col justify-center">
                {deptPieData.length === 0 ? (
                  <div className="text-zinc-500 text-center text-xs font-semibold py-8">
                    No workforce records available.
                  </div>
                ) : (
                  <div className="w-full h-full relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={deptPieData}
                          cx="50%"
                          cy="42%"
                          innerRadius={55}
                          outerRadius={75}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {deptPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ background: '#09090b', borderColor: '#27272a', borderRadius: '8px' }}
                          itemStyle={{ fontSize: '11px', fontWeight: 'bold' }}
                          formatter={(value: any, name: any, props: any) => [
                            `${value} staff (Attr: ${props.payload.attritionRate}%)`,
                            name
                          ]}
                        />
                        <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '10.5px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            {/* Salary Slabs distributions inside departments */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 lg:col-span-2 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-zinc-100" />
                  Salary Bands Structure
                </h3>
                <span className="text-[10px] text-zinc-400 font-bold uppercase">Tier Headcount</span>
              </div>
              <div className="h-[250px] w-full">
                {salarySlabData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-zinc-500 text-xs font-semibold">
                    No payroll structure records.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={salarySlabData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <XAxis dataKey="name" stroke="#71717a" fontSize={10} tickLine={false} />
                      <YAxis stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{ background: '#09090b', borderColor: '#27272a', borderRadius: '8px' }}
                        labelStyle={{ color: '#fff', fontSize: '11px', fontWeight: 'bold' }}
                        itemStyle={{ fontSize: '11px', fontWeight: 'bold' }}
                      />
                      <Legend verticalAlign="top" height={30} iconType="circle" wrapperStyle={{ fontSize: '10.5px' }} />
                      <Bar dataKey="Upto 5k" stackId="a" fill="#ffffff" />
                      <Bar dataKey="5k-10k" stackId="a" fill="#e4e4e7" />
                      <Bar dataKey="10k-15k" stackId="a" fill="#a1a1aa" />
                      <Bar dataKey="15k+" stackId="a" fill="#52525b" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Department statistics details breakdown table */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-zinc-100" />
                  Department Demographic & Compensation Breakdowns
                </h3>
              </div>
            </div>

            <div className="overflow-x-auto text-left">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800 text-[10px] font-bold text-zinc-400 uppercase tracking-wider bg-zinc-950">
                    <th className="px-5 py-3">Department</th>
                    <th className="px-5 py-3">Total Employees</th>
                    <th className="px-5 py-3">Attrition Headcount</th>
                    <th className="px-5 py-3 text-right">Avg Monthly Salary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800 text-xs text-zinc-200">
                  {demographics?.compensation_trends?.map((t) => {
                    const matchedDept = demographics.department_distribution.find(d => d.department === t.department);
                    return (
                      <tr key={t.department} className="hover:bg-zinc-950 transition-colors">
                        <td className="px-5 py-3.5 font-bold text-zinc-100">
                          {t.department}
                        </td>
                        <td className="px-5 py-3.5 text-zinc-300 font-semibold">
                          {matchedDept ? matchedDept.count : 0} employees
                        </td>
                        <td className="px-5 py-3.5 text-zinc-400 font-semibold">
                          <span className="text-rose-400 font-bold">{matchedDept ? matchedDept.attrition : 0}</span> staff
                          <span className="text-[10px] text-rose-500/80 ml-1">({matchedDept ? matchedDept.attrition_rate : 0}%)</span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-200 text-right font-bold text-emerald-400">
                          ${t.avg_income.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- CONTENT BLOCK 3: SATISFACTION & ENGAGEMENT TAB --- */}
      {activeTab === 'satisfaction' && (
        <div className="flex flex-col gap-6 animate-fadeIn">

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* Satisfaction Index Bar Chart */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Smile className="w-4 h-4 text-zinc-100" />
                  Workforce Sentiment Ratings
                </h3>
                <span className="text-[10px] text-zinc-400 font-bold uppercase">Index (Scale 1-4)</span>
              </div>
              <div className="h-[260px] w-full">
                {satIndexData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-500 text-xs font-semibold">
                    No satisfaction scores recorded.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={satIndexData} layout="vertical" margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
                      <XAxis type="number" stroke="#71717a" domain={[0, 4]} fontSize={10} tickLine={false} />
                      <YAxis dataKey="name" type="category" stroke="#71717a" fontSize={10.5} tickLine={false} width={80} />
                      <Tooltip
                        contentStyle={{ background: '#09090b', borderColor: '#27272a', borderRadius: '8px' }}
                        labelStyle={{ color: '#fff', fontSize: '11px', fontWeight: 'bold' }}
                        itemStyle={{ fontSize: '11px', fontWeight: 'bold' }}
                      />
                      <Bar dataKey="Rating" radius={[0, 4, 4, 0]}>
                        {satIndexData.map((entry, idx) => (
                          <Cell key={`cell-${idx}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Overtime Attrition Impact Chart */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  Overtime Correlation with Attrition
                </h3>
                <span className="text-[10px] text-zinc-400 font-bold uppercase">Retention Risk</span>
              </div>
              <div className="h-[260px] w-full">
                {overtimeAttritionData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-500 text-xs font-semibold">
                    No overtime correlation records.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overtimeAttritionData} margin={{ top: 15, right: 10, left: -25, bottom: 0 }}>
                      <XAxis dataKey="category" stroke="#71717a" fontSize={10.5} tickLine={false} />
                      <YAxis stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} unit="%" />
                      <Tooltip
                        contentStyle={{ background: '#09090b', borderColor: '#27272a', borderRadius: '8px' }}
                        labelStyle={{ color: '#fff', fontSize: '11px', fontWeight: 'bold' }}
                        itemStyle={{ fontSize: '11px', fontWeight: 'bold' }}
                        formatter={(value) => [`${value}% attrition`, 'Rate']}
                      />
                      <Bar dataKey="rate" radius={[4, 4, 0, 0]}>
                        <Cell fill="#ffffff" />
                        <Cell fill="#52525b" />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Actionable insight summary card */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-3.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <AlertCircle className="w-4.5 h-4.5 text-zinc-100" />
              Organizational Health & Retention Recommendations
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Based on the loaded database cohort of <strong className="text-white">1,470 employees</strong>, there is a substantial retention risk correlated with overtime obligations. Employees working overtime exhibit an attrition rate of <strong className="text-rose-400 font-semibold">30.5%</strong>, compared to just <strong className="text-emerald-400 font-semibold">10.4%</strong> for standard hours.
              <br className="mt-1" />
              <strong>Recommendation:</strong> HR admins should review workload balances in Research & Development and Sales departments to optimize engagement and curb attrition.
            </p>
          </div>
        </div>
      )}

    </div>
  )
}
