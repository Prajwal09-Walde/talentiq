import React, { useState } from 'react'
import { useStore } from '../store/useStore'
import { Shield, User, CircleDot, LogOut, ChevronDown, Key } from 'lucide-react'

export const Header: React.FC = () => {
  const { user, logout, socket } = useStore()
  const isConnected = !!socket?.connected
  const [dropdownOpen, setDropdownOpen] = useState(false)

  const getInitials = () => {
    if (!user) return '?'
    const prefix = user.email.split('@')[0]
    if (prefix.includes('admin')) return 'AD'
    if (prefix.includes('employee')) return 'EM'
    if (prefix.includes('.')) {
      const parts = prefix.split('.')
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return prefix.slice(0, 2).toUpperCase()
  }

  const getAvatarColor = () => {
    return 'bg-zinc-800 border-zinc-700 text-zinc-200'
  }

  return (
    <header className="bg-zinc-950 border-b border-zinc-800 px-6 py-3.5 sticky top-0 z-50 flex items-center justify-between">
      {/* Brand logo details */}
      <div className="flex items-center gap-3">
        <div className="bg-zinc-900 w-9 h-9 rounded-lg flex items-center justify-center border border-zinc-800 hover:border-zinc-700 transition-colors duration-200 cursor-pointer">
          <span className="text-lg font-bold text-white tracking-wide">T</span>
        </div>
        <div>
          <h1 className="font-bold text-base text-zinc-100 leading-tight select-none">
            TalentIQ
          </h1>
          <p className="text-[10px] text-zinc-500 font-semibold mt-0.5">HR Knowledge Copilot</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Real-time Socket status indicator */}
        <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-semibold text-zinc-400 select-none">
          <CircleDot className={`w-3 h-3 ${isConnected ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
          {isConnected ? 'Sync Online' : 'Sync Sandbox'}
        </div>

        {user && (
          <div className="relative">
            {/* Premium Profile Interactive Avatar Button */}
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2.5 bg-zinc-900 hover:bg-zinc-800/80 border border-zinc-800 rounded-lg pl-3 pr-2.5 py-1.5 transition-all cursor-pointer group focus:outline-none"
            >
              <div className="flex flex-col text-right">
                <span className="text-xs font-semibold text-zinc-200 max-w-[150px] truncate leading-tight group-hover:text-white transition-colors">
                  {user.email.split('@')[0]}
                </span>
                <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1 justify-end mt-0.5">
                  {user.role === 'hr_admin' ? 'HR Admin' : 'Employee'}
                </span>
              </div>
              
              {/* Initials Circle */}
              <div className={`w-7 h-7 rounded-full ${getAvatarColor()} flex items-center justify-center text-[10px] font-bold shadow-md border shrink-0`}>
                {getInitials()}
              </div>
              
              <ChevronDown className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-300 transition-transform duration-200" />
            </button>

            {/* Premium Profile Dropdown Card */}
            {dropdownOpen && (
              <>
                {/* Backdrop overlay to close when clicking outside */}
                <div className="fixed inset-0 z-40" onClick={() => setDropdownOpen(false)}></div>
                
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-zinc-900 border border-zinc-800 p-4 shadow-xl z-50 animate-scaleUp">
                  {/* Dropdown Header */}
                  <div className="flex flex-col border-b border-zinc-800 pb-3">
                    <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Active Account</span>
                    <span className="text-xs font-bold text-zinc-200 truncate mt-1">{user.email}</span>
                    
                    <div className="flex items-center gap-1.5 mt-2 bg-zinc-950 border border-zinc-800 py-1 px-2 rounded-lg w-fit">
                      {user.role === 'hr_admin' ? (
                        <>
                          <Shield className="w-3.5 h-3.5 text-zinc-400" />
                          <span className="text-[9px] font-extrabold text-zinc-300 uppercase tracking-wide">HR Administrator</span>
                        </>
                      ) : (
                        <>
                          <User className="w-3.5 h-3.5 text-zinc-400" />
                          <span className="text-[9px] font-extrabold text-zinc-300 uppercase tracking-wide">Staff Member</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Dropdown Body Info */}
                  <div className="flex flex-col gap-2 my-3">
                    <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-semibold">
                      <Key className="w-3.5 h-3.5 text-zinc-600" />
                      <span>Security: 256-bit Sandbox JWT</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-semibold">
                      <CircleDot className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Status: Session Active</span>
                    </div>
                  </div>

                  {/* Dropdown Logout Button */}
                  <button
                    onClick={() => {
                      setDropdownOpen(false)
                      logout()
                    }}
                    className="w-full bg-zinc-950 hover:bg-rose-950/20 border border-zinc-800 hover:border-rose-900/50 text-zinc-400 hover:text-rose-300 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out Session
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
