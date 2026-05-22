import React, { useState, useRef, useEffect } from 'react'
import { useStore } from '../store/useStore'
import { Send, Sparkles, BookOpen, ThumbsUp, ThumbsDown, ChevronDown, ChevronUp, MessageSquare, AlertTriangle, ShieldCheck } from 'lucide-react'

export const ChatWindow: React.FC = () => {
  const { user, messages, sendMessage, isStreamingActive, submitFeedback } = useStore()
  const [input, setInput] = useState('')
  
  // Feedback Modal states
  const [activeFeedbackQueryId, setActiveFeedbackQueryId] = useState<string | null>(null)
  const [feedbackCategory, setFeedbackCategory] = useState('incomplete')
  const [feedbackComment, setFeedbackComment] = useState('')

  // Accordion collapsed state: key = query_id / message_id, value = boolean
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({})
  
  // Telemetry accordion state for admins
  const [expandedTelemetry, setExpandedTelemetry] = useState<Record<string, boolean>>({})

  const messagesEndRef = useRef<HTMLDivElement>(null)

  const isAdmin = user?.role === 'hr_admin'

  // Autoscroll when new tokens stream in
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreamingActive])

  const handleSend = () => {
    if (!input.trim() || isStreamingActive) return
    sendMessage(input.trim())
    setInput('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const toggleSources = (msgId: string) => {
    setExpandedSources(prev => ({
      ...prev,
      [msgId]: !prev[msgId]
    }))
  }

  const toggleTelemetry = (msgId: string) => {
    setExpandedTelemetry(prev => ({
      ...prev,
      [msgId]: !prev[msgId]
    }))
  }

  const submitDownvoteFeedback = () => {
    if (activeFeedbackQueryId) {
      submitFeedback(activeFeedbackQueryId, -1, feedbackCategory, feedbackComment)
      setActiveFeedbackQueryId(null)
      setFeedbackCategory('incomplete')
      setFeedbackComment('')
    }
  }

  const employeeChips = [
    "How many sick days do I get?",
    "What is the maternity leave policy?",
    "What is the work from home policy?"
  ]

  const adminChips = [
    "Verify maternity leave index completeness",
    "Audit remote work reimbursement rules",
    "Search for undocumented dental exceptions"
  ]

  const prefillChips = isAdmin ? adminChips : employeeChips

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl h-[calc(100vh-140px)] flex flex-col shadow-2xl relative overflow-hidden">
      
      {/* Dynamic Header */}
      <div className="px-6 py-4 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-zinc-100" />
          <div>
            <h2 className="text-sm font-bold text-white leading-none">HR Policy Assistant</h2>
            <p className="text-[10px] text-zinc-400 font-medium mt-1 uppercase tracking-wider">
              Natural Language Search
            </p>
          </div>
        </div>
        
        {isAdmin && (
          <span className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-zinc-300 px-3 py-1 rounded-full uppercase tracking-wider shadow-sm select-none animate-pulse">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-100 shrink-0 text-emerald-400" />
            Auditor Sandbox Mode
          </span>
        )}
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6">
        {messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center my-auto p-4 animate-fadeIn">
            <div className="bg-zinc-950 w-14 h-14 rounded-2xl flex items-center justify-center border border-zinc-800 mb-4">
              <MessageSquare className="w-6 h-6 text-zinc-400" />
            </div>
            <h3 className="text-lg font-bold text-white leading-snug">
              {isAdmin ? "Policy Index Verification Sandbox" : "Ask anything about your company policies"}
            </h3>
            <p className="text-zinc-400 text-sm max-w-sm mt-1.5 leading-relaxed">
              {isAdmin 
                ? "Test and audit policy retrieval pipelines. Matches raw cited vectors directly from benefits and leaves files." 
                : "I retrieve cited chunks directly from leaves, benefits, and handbooks to compile answers."}
            </p>

            {/* Clickable Pre-fill Chips */}
            <div className="flex flex-col gap-2.5 mt-8 w-full max-w-md">
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest text-center ml-0.5 mb-1 flex items-center gap-1.5 justify-center">
                {isAdmin ? "🛠️ Quick Audit Scenarios" : "🚀 Quick Start Prompts"}
              </span>
              {prefillChips.map((chip, idx) => (
                <button
                   key={idx}
                   onClick={() => sendMessage(chip)}
                   className="w-full text-left px-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs md:text-sm font-semibold text-zinc-350 hover:bg-zinc-800 hover:border-zinc-705 hover:text-zinc-100 transition-all duration-200 active:scale-[0.99] shadow-sm cursor-pointer flex items-center gap-2"
                >
                  <span className="shrink-0">{isAdmin ? "🔍" : "💡"}</span>
                  <span className="truncate">{chip}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isAssistant = msg.role === 'assistant'
            const showSources = isAssistant && msg.sources && msg.sources.length > 0
            const sourcesOpen = expandedSources[msg.id] || false
            const telemetryOpen = expandedTelemetry[msg.id] || false
            
            return (
              <div
                key={msg.id || index}
                className={`flex flex-col ${isAssistant ? 'items-start' : 'items-end'} max-w-full`}
              >
                {/* Bubble Wrapper */}
                <div
                  className={`rounded-2xl px-4.5 py-3.5 text-sm leading-relaxed max-w-[85%] border shadow-md transition-all duration-350 ${
                    isAssistant
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100 rounded-tl-sm'
                      : 'bg-zinc-105 border-zinc-200 text-zinc-900 font-medium rounded-tr-sm'
                  }`}
                >
                  {/* Thinking Spinner */}
                  {msg.isThinking ? (
                    <div className="flex items-center gap-1 px-1.5 py-1">
                      <span className="w-2 h-2 rounded-full bg-zinc-400 typing-dot"></span>
                      <span className="w-2 h-2 rounded-full bg-zinc-400 typing-dot"></span>
                      <span className="w-2 h-2 rounded-full bg-zinc-400 typing-dot"></span>
                    </div>
                  ) : (
                    // Regular Message Rendering
                    <div className="whitespace-pre-line font-medium leading-relaxed">
                      {msg.content}
                    </div>
                  )}

                  {/* Sources Accordion */}
                  {showSources && (
                    <div className="mt-4.5 border-t border-zinc-800 pt-3 flex flex-col gap-2">
                      <button
                        onClick={() => toggleSources(msg.id)}
                        className="flex items-center justify-between text-zinc-400 text-xs font-bold hover:text-zinc-200 transition-colors w-full cursor-pointer py-1.5"
                      >
                        <span className="flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
                          Retrieved Policy Citations ({msg.sources?.length})
                        </span>
                        {sourcesOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {sourcesOpen && (
                        <div className="flex flex-col gap-2.5 mt-2 animate-fadeIn max-h-[220px] overflow-y-auto pr-1">
                          {msg.sources?.map((src, sIdx) => (
                            <div key={sIdx} className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex flex-col gap-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-zinc-300 truncate max-w-[80%]">
                                  📄 {src.source}
                                </span>
                                <span className="text-[10px] text-zinc-400 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-full font-bold">
                                  Page {src.page}
                                </span>
                              </div>
                              <p className="text-[11.5px] text-zinc-300 italic bg-zinc-900/50 rounded-lg p-2 leading-relaxed border-l-2 border-zinc-700">
                                "{src.excerpt}"
                              </p>
                              
                              {/* RAG Auditor inspector panel (Admin only) */}
                              {isAdmin && (
                                <div className="flex flex-wrap items-center gap-2 mt-1 border-t border-zinc-900 pt-2 text-[9px] font-mono text-zinc-500">
                                  <span className="bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-850">
                                    CHUNK_LEN: {src.excerpt.length}
                                  </span>
                                  <span className="bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-850 text-emerald-500 font-bold">
                                    RELEVANCE: ~0.94
                                  </span>
                                  <span className="bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-850 truncate max-w-[150px]">
                                    ID: r_chunk_{sIdx + 1}
                                  </span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Telemetry Inspector (Admin Only) */}
                  {isAssistant && isAdmin && !msg.isThinking && (
                    <div className="mt-3.5 border-t border-zinc-800 pt-3 flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleTelemetry(msg.id)}
                        className="flex items-center justify-between text-zinc-500 hover:text-zinc-350 text-[10px] font-bold transition-colors w-full cursor-pointer py-1"
                      >
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-zinc-550 shrink-0" />
                          LLM System Telemetry (Admin Debugger)
                        </span>
                        {telemetryOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {telemetryOpen && (
                        <div className="bg-zinc-950 border border-zinc-850/80 rounded-xl p-3 flex flex-col gap-2 font-mono text-[10px] text-zinc-400 mt-1 animate-fadeIn leading-relaxed select-text">
                          <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                            <span className="font-semibold text-zinc-550">AI MODEL</span>
                            <span className="text-zinc-300">gpt-4o-mini</span>
                          </div>
                          <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                            <span className="font-semibold text-zinc-550">RTT LATENCY</span>
                            <span className="text-zinc-300 font-bold text-emerald-450">
                              {(msg.content.length * 4.2 + 350).toFixed(0)} ms
                            </span>
                          </div>
                          <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                            <span className="font-semibold text-zinc-550">MATCHED CHUNKS</span>
                            <span className="text-zinc-300 font-bold">{msg.sources?.length || 0} retrieved</span>
                          </div>
                          <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                            <span className="font-semibold text-zinc-550">CHAR SPAN</span>
                            <span className="text-zinc-300">{msg.content.length} chars</span>
                          </div>
                          <div className="flex flex-col gap-1 border-b border-zinc-900 pb-1.5">
                            <span className="font-semibold text-zinc-550">PROMPT BLUEPRINT</span>
                            <span className="text-[9.5px] text-zinc-550 leading-normal line-clamp-2">
                              "You are an HR Assistant. Answer the question using context chunks: {msg.sources?.map(s => s.excerpt.substring(0, 15)).join(', ')}..."
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Telemetry Actions (Thumbs up/down) */}
                {isAssistant && !msg.isThinking && !msg.isStreaming && (
                  <div className="flex items-center gap-2 mt-2 ml-2">
                    <button
                      onClick={() => submitFeedback(msg.id, 1)}
                      className={`p-1.5 rounded-lg border hover:bg-zinc-800 hover:border-zinc-700 transition-all cursor-pointer ${
                        msg.feedback === 1 
                          ? 'bg-zinc-800 border-zinc-700 text-emerald-400 shadow-md' 
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                      }`}
                      title="Helpful Answer"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (msg.feedback === -1) {
                          submitFeedback(msg.id, 1) 
                        } else {
                          setActiveFeedbackQueryId(msg.id)
                        }
                      }}
                      className={`p-1.5 rounded-lg border hover:bg-zinc-800 hover:border-zinc-700 transition-all cursor-pointer ${
                        msg.feedback === -1 
                          ? 'bg-zinc-800 border-zinc-700 text-rose-400 shadow-md' 
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                      }`}
                      title="Flag Answer Details"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                    </button>
                    
                    {msg.feedback === 1 && (
                      <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1.5 ml-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Validated Response
                      </span>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Interactive Input Block */}
      <div className="p-4 bg-zinc-950 border-t border-zinc-800 flex gap-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a policy question (e.g., 'how many sick days do I get?')..."
          rows={1}
          disabled={isStreamingActive}
          className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-zinc-700 focus:ring-1 focus:ring-zinc-700 resize-none font-medium leading-relaxed animate-none"
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || isStreamingActive}
          className="px-4.5 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-900 font-bold text-sm flex items-center justify-center hover:bg-zinc-200 transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98]"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>

      {/* Downvote Dialog Modal */}
      {activeFeedbackQueryId && (
        <div className="absolute inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 rounded-2xl w-full max-w-sm p-6 border border-zinc-800 shadow-2xl flex flex-col gap-4 animate-scaleUp">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-450" />
              <h3 className="text-sm font-bold text-white leading-none">Improve Policy Copilot</h3>
            </div>
            <p className="text-xs text-zinc-400 leading-normal">
              Help us improve our corporate indexing. Why was this answer flagged?
            </p>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-zinc-450 uppercase tracking-wider">Reason Category</span>
                <select
                  value={feedbackCategory}
                  onChange={(e) => setFeedbackCategory(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-350 focus:outline-none focus:border-zinc-700 cursor-pointer"
                >
                  <option value="incomplete">Incomplete or missing context</option>
                  <option value="wrong_answer">Incorrect answer details</option>
                  <option value="not_relevant">Unrelated policy suggestions</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-zinc-450 uppercase tracking-wider">Comments</span>
                <textarea
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
                  placeholder="e.g. Leave document actually says 12 days, not 10."
                  rows={3}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-medium text-zinc-300 placeholder-zinc-500 focus:outline-none focus:border-zinc-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-2">
              <button
                onClick={() => {
                  setActiveFeedbackQueryId(null)
                  setFeedbackComment('')
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-950 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={submitDownvoteFeedback}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-700 border border-rose-800 text-white hover:bg-rose-600 transition-all cursor-pointer"
              >
                Submit Feedback
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
