import React, { useEffect, useState } from 'react'
import { useStore } from './store/useStore'
import { Header } from './components/Header'
import { DocUploader } from './components/DocUploader'
import { ChatWindow } from './components/ChatWindow'
import { AnalyticsDashboard } from './components/AnalyticsDashboard'
import { Login } from './components/Login'
import { MessageSquare, BarChart3, Database, Sparkles } from 'lucide-react'

const App: React.FC = () => {
  const { user, initSocket, fetchDocuments, fetchAnalytics, fetchDemographics } = useStore()
  
  // Navigation Tabs for Admin
  const [activeTab, setActiveTab] = useState<'chat' | 'analytics' | 'documents'>('chat')

  useEffect(() => {
    // 1. Initialise socket listeners on load
    initSocket()
    
    // 2. Fetch basic cache details if user is active
    if (user) {
      fetchDocuments()
      fetchAnalytics()
      fetchDemographics()
    }
  }, [user])

  if (!user) {
    return <Login />
  }

  const isAdmin = user.role === 'hr_admin'

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 flex flex-col font-sans relative pb-8 selection:bg-zinc-800 selection:text-zinc-100">
      
      {/* Global Header */}
      <Header />

      {/* Tab Nav for HR Admin roles */}
      {isAdmin && (
        <div className="max-w-7xl w-full mx-auto px-6 mt-6 flex justify-center md:justify-start">
          <div className="inline-flex rounded-xl bg-zinc-900 border border-zinc-800 p-1 shadow-md shadow-black/20">
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-zinc-100 border border-zinc-200 text-zinc-900'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              HR Copilot Chat
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-zinc-100 border border-zinc-200 text-zinc-900'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Insights Dashboard
            </button>
            <button
              onClick={() => setActiveTab('documents')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'documents'
                  ? 'bg-zinc-100 border border-zinc-200 text-zinc-900'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Document Indexes
            </button>
          </div>
        </div>
      )}

      {/* Main Container */}
      <main className="max-w-7xl w-full mx-auto px-6 mt-6 flex-1 flex flex-col">
        {isAdmin ? (
          /* Admin View (Renders navigated tab) */
          <div className="flex-1 flex flex-col">
            {activeTab === 'chat' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 items-stretch">
                <div className="lg:col-span-2">
                  <ChatWindow />
                </div>
                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 h-fit">
                  <DocUploader />
                </div>
              </div>
            )}
            
            {activeTab === 'analytics' && <AnalyticsDashboard />}
            
            {activeTab === 'documents' && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-2xl mx-auto w-full">
                <DocUploader />
              </div>
            )}
          </div>
        ) : (
          /* Employee View (Split layouts) */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 items-stretch">
            <div className="lg:col-span-2">
              <ChatWindow />
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 h-fit flex flex-col gap-4">
              <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
                <Sparkles className="w-5 h-5 text-zinc-100" />
                <h3 className="text-sm font-bold text-white leading-none">Your Employee Space</h3>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed font-medium">
                You are currently signed in as an Employee. You can query any company leaves, remote setups, or health care benefits.
              </p>
              <DocUploader />
            </div>
          </div>
        )}
      </main>

    </div>
  )
}

export default App
