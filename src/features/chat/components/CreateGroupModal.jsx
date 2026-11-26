
import { useState } from 'react'

export default function CreateGroupModal({
  isOpen,
  onClose,
  onCreate,
  students = [],
}) {
  const [groupName, setGroupName] = useState('')
  const [selectedMembers, setSelectedMembers] = useState([])
  const [search, setSearch] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  if (!isOpen) return null

  const filteredStudents = students.filter(student =>
    student.name.toLowerCase().includes(search.toLowerCase())
  )

  function toggleMember(student) {
    setSelectedMembers(previous =>
      previous.includes(student.id)
        ? previous.filter(id => id !== student.id)
        : [...previous, student.id]
    )
  }

  async function handleCreate() {
    const selectedStudents = students.filter(student =>
      selectedMembers.includes(student.id)
    )

    if (!groupName.trim() || selectedStudents.length < 2) return

    try {
      setIsCreating(true)

      await onCreate(groupName.trim(), selectedStudents)

      setGroupName('')
      setSelectedMembers([])
      setSearch('')
      onClose()
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">

      <div className="w-full max-w-lg bg-[#1c1c2b] border border-white/10 rounded-2xl shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">

          <div>
            <h2 className="text-xl font-bold text-white">
              Create Study Group
            </h2>

            <p className="text-sm text-slate-400 mt-1">
              Bring your study partners together.
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white transition text-xl"
          >
            ×
          </button>

        </div>

        {/* Form */}
        <div className="p-6 space-y-5">

          {/* Group Name */}
          <div>
            <label className="block text-sm font-semibold text-slate-200 mb-2">
              Group Name
            </label>

            <input
              type="text"
              placeholder="e.g. Data Structures Study Group"
              value={groupName}
              maxLength={60}
              onChange={event => setGroupName(event.target.value)}
              className="w-full bg-[#11111b] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
            />
          </div>

          {/* Members */}
          <div>

            <div className="flex items-center justify-between mb-3">

              <label className="text-sm font-semibold text-slate-200">
                Select Students
              </label>

              <span className="text-xs font-medium text-indigo-300 bg-indigo-500/10 px-3 py-1 rounded-full">
                {selectedMembers.length} selected
              </span>

            </div>

            {/* Search students */}
            <input
              type="text"
              placeholder="Search students..."
              value={search}
              onChange={event => setSearch(event.target.value)}
              className="w-full bg-[#11111b] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition mb-3"
            />

            {/* Student list */}
            <div className="max-h-56 overflow-y-auto space-y-1 pr-1">

              {filteredStudents.length === 0 ? (
                <div className="text-center py-8 text-sm text-slate-500">
                  No students found.
                </div>
              ) : (
                filteredStudents.map(student => {
                  const selected = selectedMembers.includes(student.id)

                  return (
                    <label
                      key={student.id}
                      className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition border ${
                        selected
                          ? 'bg-indigo-500/10 border-indigo-500/30'
                          : 'border-transparent hover:bg-white/5'
                      }`}
                    >

                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleMember(student)}
                        className="w-4 h-4 accent-indigo-500"
                      />

                      <div className="w-9 h-9 rounded-full bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold">
                        {student.name.charAt(0).toUpperCase()}
                      </div>

                      <span className="text-sm font-medium text-slate-200 flex-1">
                        {student.name}
                      </span>

                      {selected && (
                        <span className="text-indigo-400 text-sm">
                          ✓
                        </span>
                      )}

                    </label>
                  )
                })
              )}

            </div>

            <p className="text-xs text-slate-500 mt-3">
              Select at least 2 students to create a group.
            </p>

          </div>

        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-5 border-t border-white/10 bg-[#171725]">

          <button
            onClick={onClose}
            disabled={isCreating}
            className="flex-1 py-3 rounded-xl border border-white/10 text-slate-300 font-semibold hover:bg-white/5 transition disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            onClick={handleCreate}
            disabled={
              !groupName.trim() ||
              selectedMembers.length < 2 ||
              isCreating
            }
            className="flex-1 py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isCreating ? 'Creating...' : 'Create Group'}
          </button>

        </div>

      </div>

    </div>
  )
}
