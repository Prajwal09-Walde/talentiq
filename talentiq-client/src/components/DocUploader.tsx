import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { useStore } from '../store/useStore'
import { UploadCloud, FileText, FileSpreadsheet, CheckCircle, Loader2, AlertCircle, Eye, X, Trash2 } from 'lucide-react'

export const DocUploader: React.FC = () => {
  const { user, documents, isUploading, uploadProgress, uploadFile, downloadDocument, deleteDocument } = useStore()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0])
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/msword': ['.doc']
    },
    multiple: false,
    disabled: isUploading
  })

  // Utility to display human readable file size
  const formatBytes = (bytes: number, decimals = 2) => {
    if (!bytes) return '0 Bytes'
    const k = 1024
    const dm = decimals < 0 ? 0 : decimals
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
  }

  const handleManualUpload = async () => {
    if (!selectedFile) return
    try {
      await uploadFile(selectedFile)
      setSelectedFile(null)
    } catch (err) {
      console.error(err)
    }
  }

  const handleCancelSelection = () => {
    setSelectedFile(null)
  }

  const isAdmin = user?.role === 'hr_admin'

  return (
    <div className="flex flex-col gap-6">
      
      {/* Title Header */}
      <div className="flex flex-col">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          {isAdmin ? 'Document Management' : 'Company Knowledge Base'}
        </h2>
        <p className="text-zinc-400 text-sm mt-1">
          {isAdmin 
            ? 'Upload and index HR policy documents (PDF, DOCX) to expand the Copilot\'s knowledge.' 
            : 'View active HR leaves, policies, and handbooks currently indexed in the Copilot database.'
          }
        </p>
      </div>

      {/* Upload Block - restricted to admins only */}
      {isAdmin && (
        <>
          {selectedFile ? (
            /* Manual Staged Selection UI */
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-4 animate-scaleUp">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                  File Selected (Awaiting Manual Upload)
                </span>
                {!isUploading && (
                  <button 
                    onClick={handleCancelSelection}
                    className="p-1 rounded-lg text-zinc-500 hover:text-zinc-300 hover:bg-zinc-950 transition-colors cursor-pointer"
                    title="Cancel selection"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3.5">
                <div className="p-3 bg-zinc-950 border border-zinc-800 text-zinc-300 rounded-xl">
                  {selectedFile.name.toLowerCase().endsWith('.pdf') ? (
                    <FileText className="w-6 h-6 text-zinc-100" />
                  ) : (
                    <FileSpreadsheet className="w-6 h-6 text-zinc-400" />
                  )}
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-sm font-bold text-white truncate" title={selectedFile.name}>
                    {selectedFile.name}
                  </span>
                  <span className="text-xs text-zinc-400 font-medium mt-0.5">
                    {formatBytes(selectedFile.size)}
                  </span>
                </div>
              </div>

              {isUploading ? (
                /* Dynamic Indexing Progress Bar */
                <div className="w-full flex flex-col gap-2 mt-2">
                  <p className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 text-zinc-400 animate-spin" />
                    Uploading and indexing document...
                  </p>
                  <div className="w-full bg-zinc-950 border border-zinc-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-zinc-100 h-full rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${uploadProgress}%` }}
                    ></div>
                  </div>
                  <span className="text-[10px] text-zinc-400 font-bold self-end">{uploadProgress}%</span>
                </div>
              ) : (
                /* Action controls */
                <div className="flex items-center gap-2 mt-1 self-end w-full">
                  <button
                    onClick={handleCancelSelection}
                    className="flex-1 px-4 py-2.5 rounded-xl text-xs font-bold bg-zinc-950 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleManualUpload}
                    className="flex-1 px-4 py-2.5 rounded-xl text-xs font-black bg-zinc-100 border border-zinc-200 text-zinc-900 hover:bg-zinc-200 transition-all cursor-pointer shadow-md"
                  >
                    Upload & Index
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Drag & Drop Area */
            <div
              {...getRootProps()}
              className={`bg-zinc-900 rounded-2xl p-8 border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 ${
                isDragActive
                  ? 'border-zinc-100 bg-zinc-950'
                  : 'border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <input {...getInputProps()} />
              
              <div className="bg-zinc-950 w-16 h-16 rounded-full flex items-center justify-center border border-zinc-800 mb-4">
                <UploadCloud className="w-8 h-8 text-zinc-400" />
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-zinc-200">
                  {isDragActive ? 'Drop your document here' : 'Drag & drop HR policies here'}
                </p>
                <p className="text-xs text-zinc-400">
                  or click to browse from device (PDF, DOCX up to 10MB)
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {/* Indexed Documents Table / List */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col shadow-md">
        <div className="border-b border-zinc-800 px-5 py-4 bg-zinc-950 flex items-center justify-between">
          <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
            Indexed Knowledge ({documents.length})
          </span>
        </div>
        
        {documents.length === 0 ? (
          <div className="px-5 py-12 text-center text-zinc-500 text-sm font-medium">
            No policy documents uploaded yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800 max-h-[350px] overflow-y-auto">
            {documents.map((doc) => {
              const isPdf = doc.filename.toLowerCase().endsWith('.pdf')
              return (
                <div key={doc.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-zinc-950 transition-colors">
                  <div className="flex items-center gap-3.5 max-w-[60%]">
                    <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-400">
                      {isPdf ? (
                        <FileText className="w-5 h-5 text-zinc-100" />
                      ) : (
                        <FileSpreadsheet className="w-5 h-5 text-zinc-400" />
                      )}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-semibold text-white truncate" title={doc.filename}>
                        {doc.filename}
                      </span>
                      <span className="text-[10px] text-zinc-400 font-medium mt-0.5">
                        {formatBytes(doc.size)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Dynamic Status Badge */}
                    {doc.status === 'completed' && (
                      <button
                        onClick={() => downloadDocument(doc.id, doc.filename)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-zinc-950 border border-emerald-800 hover:border-emerald-600 text-emerald-400 transition-all cursor-pointer hover:bg-zinc-900 active:scale-95 shadow-sm"
                        title="Read and view document"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Read
                      </button>
                    )}
                    {doc.status === 'indexing' && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-amber-800 text-amber-400 animate-pulse">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Indexing
                      </span>
                    )}
                    {doc.status === 'error' && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-rose-800 text-rose-400">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Failed
                      </span>
                    )}

                    {/* Admin Delete Action */}
                    {isAdmin && (
                      <button
                        onClick={async () => {
                          if (window.confirm(`Are you sure you want to permanently delete "${doc.filename}"? This will remove all database records, physical file storage, and indexed RAG search chunks.`)) {
                            await deleteDocument(doc.id)
                          }
                        }}
                        className="inline-flex items-center justify-center p-2 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-950/30 border border-zinc-800 hover:border-rose-900/50 transition-all cursor-pointer active:scale-95 shadow-sm"
                        title="Delete document and clear RAG indexes"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
