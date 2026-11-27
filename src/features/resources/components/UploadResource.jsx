
import { useState } from 'react'

export default function UploadResource({ onUpload, onClose, profile }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [section, setSection] = useState('')
  const [subject, setSubject] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)

  const year = profile?.year || ''
  const branch = profile?.branch || profile?.course || ''

  const subjects = Array.isArray(profile?.subjects)
    ? profile.subjects
    : typeof profile?.subjects === 'string'
      ? profile.subjects.split(',').map((item) => item.trim()).filter(Boolean)
      : []

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!profile) {
      setError('Your student profile could not be loaded. Please complete onboarding first.')
      return
    }

    if (!year || !branch) {
      setError('Your year or branch is missing from your student profile.')
      return
    }

    if (!title.trim()) {
      setError('Please enter a resource title.')
      return
    }

    if (!section.trim()) {
      setError('Please enter your section.')
      return
    }

    if (!subject) {
      setError('Please select a subject.')
      return
    }

    if (!file) {
      setError('Please select a file.')
      return
    }

    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
    ]

    if (!allowedTypes.includes(file.type)) {
      setError('Only PDF, JPG, PNG and WEBP files are allowed.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be below 10 MB.')
      return
    }

    setUploading(true)

    try {
      await onUpload({
        title: title.trim(),
        description: description.trim(),
        year,
        branch,
        section: section.trim(),
        subject,
        file,
      })
    } catch (err) {
      setError(err.message || 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="my-auto w-full max-w-lg rounded-2xl bg-[#1c1c2b] p-6 shadow-xl"
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">
            Upload Resource
          </h2>

          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="text-xl text-[#aaa5c5] hover:text-white disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {/* Automatically fetched student details */}
        <div className="mb-5 grid grid-cols-2 gap-3">
          <div>
            <label className="mb-2 block text-sm font-medium text-[#aaa5c5]">
              Academic Year
            </label>
            <input
              value={year}
              readOnly
              className="w-full rounded-lg border border-[#39364f] bg-[#29263d] p-3 text-white"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-[#aaa5c5]">
              Branch
            </label>
            <input
              value={branch}
              readOnly
              className="w-full rounded-lg border border-[#39364f] bg-[#29263d] p-3 text-white"
            />
          </div>
        </div>

        {/* Section */}
        <label className="mb-2 block text-sm font-medium text-white">
          Section
        </label>

        <input
          value={section}
          onChange={(e) => setSection(e.target.value)}
          placeholder="e.g. CSE 1, CSE 2, CSE 3"
          disabled={uploading}
          className="mb-4 w-full rounded-lg border border-[#39364f] bg-[#29263d] p-3 text-white outline-none focus:border-violet-500"
        />

        {/* Subject */}
        <label className="mb-2 block text-sm font-medium text-white">
          Subject
        </label>

        {subjects.length > 0 ? (
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            disabled={uploading}
            className="mb-4 w-full rounded-lg border border-[#39364f] bg-[#29263d] p-3 text-white outline-none focus:border-violet-500"
          >
            <option value="">Select subject</option>
            {subjects.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        ) : (
          <p className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
            No subjects found in your profile. Please update your subjects in your profile first.
          </p>
        )}

        {/* Resource title */}
        <label className="mb-2 block text-sm font-medium text-white">
          Resource Title
        </label>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter resource title"
          disabled={uploading}
          className="mb-4 w-full rounded-lg border border-[#39364f] bg-[#29263d] p-3 text-white outline-none focus:border-violet-500"
        />

        {/* Description */}
        <label className="mb-2 block text-sm font-medium text-white">
          Description
        </label>

        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe your resource"
          disabled={uploading}
          className="mb-4 w-full rounded-lg border border-[#39364f] bg-[#29263d] p-3 text-white outline-none focus:border-violet-500"
          rows="3"
        />

        {/* File */}
        <label className="mb-2 block text-sm font-medium text-white">
          Select PDF or Image
        </label>

        <input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          disabled={uploading}
          className="mb-4 w-full rounded-lg border border-[#39364f] bg-[#29263d] p-3 text-white"
        />

        {file && (
          <p className="mb-4 text-sm text-green-400">
            Selected: {file.name}
          </p>
        )}

        {error && (
          <p className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={uploading || !profile || subjects.length === 0}
          className="w-full rounded-xl bg-violet-600 py-3 font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading ? 'Uploading...' : 'Upload Resource'}
        </button>
      </form>
    </div>
  )
}
