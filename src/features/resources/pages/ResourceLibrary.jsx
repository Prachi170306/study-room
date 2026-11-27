
import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '../../../firebase'

import ResourceCard from '../components/ResourceCard'
import UploadResource from '../components/UploadResource'

import {
  getBookmarks,
  toggleBookmark,
} from '../services/bookmarkService'

import {
  subscribeToResources,
  addResource,
  deleteResource,
} from '../services/resourceService'

export default function ResourceLibrary() {
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [resources, setResources] = useState([])
  const [showUpload, setShowUpload] = useState(false)
  const [bookmarks, setBookmarks] = useState([])
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)

  const [loading, setLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(true)
  const [error, setError] = useState('')

  // Listen for authentication changes.
  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser)

      if (!currentUser) {
        setProfile(null)
        setProfileLoading(false)
        setLoading(false)
        setError('Please sign in to access the Resource Library.')
      } else {
        setError('')
      }
    })
  }, [])

  // Fetch the student's Firestore profile.
  useEffect(() => {
    if (!user) return

    let cancelled = false

    const loadProfile = async () => {
      setProfileLoading(true)

      try {
        const profileRef = doc(db, 'users', user.uid)
        const profileSnapshot = await getDoc(profileRef)

        if (!cancelled) {
          setProfile(
            profileSnapshot.exists()
              ? profileSnapshot.data()
              : null
          )
        }
      } catch (err) {
        console.error('Profile loading failed:', err)

        if (!cancelled) {
          setProfile(null)
          setError('Unable to load your student profile.')
        }
      } finally {
        if (!cancelled) {
          setProfileLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      cancelled = true
    }
  }, [user])

  // Subscribe to shared resources.
  useEffect(() => {
    if (!user) return

    const unsubscribe = subscribeToResources(
      (data) => {
        setResources(data)
        setLoading(false)
      },
      (err) => {
        console.error('Resource loading failed:', err)
        setError(err.message || 'Unable to load resources.')
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [user])

  // Load personal bookmarks.
  useEffect(() => {
    if (!user) return

    let cancelled = false

    getBookmarks()
      .then((data) => {
        if (!cancelled) {
          setBookmarks(data)
        }
      })
      .catch((err) => {
        console.error('Bookmark loading failed:', err)

        if (!cancelled) {
          setError('Unable to load bookmarks.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [user])

  const handleToggleBookmark = async (resourceId) => {
    try {
      const updated = await toggleBookmark(resourceId)
      setBookmarks(updated)
    } catch (err) {
      alert(err.message || 'Unable to update bookmark.')
    }
  }

  const handleDeleteResource = async (resource) => {
  const previousResources = resources

  // Immediately remove the card from the screen.
  setResources((current) =>
    current.filter((item) => item.id !== resource.id)
  )

  try {
    await deleteResource(resource)
  } catch (err) {
    // Restore the resource if deletion fails.
    setResources(previousResources)

    console.error('Resource deletion failed:', err)
    alert(err.message || 'Unable to delete resource.')
  }
}

  const handleUpload = async (resource) => {
    try {
      await addResource(resource)
      setShowUpload(false)
    } catch (err) {
      console.error('Resource upload failed:', err)
      throw err
    }
  }

  // Search and filter resources.
  const filteredResources = resources.filter((resource) => {
    const searchText = search.toLowerCase()

    const matchesSearch =
      (resource.title || '').toLowerCase().includes(searchText) ||
      (resource.subject || '').toLowerCase().includes(searchText) ||
      (resource.description || '').toLowerCase().includes(searchText)

    const matchesFilter =
      activeFilter === 'All' ||
      (activeFilter === 'PDF' &&
        resource.fileType === 'application/pdf') ||
      (activeFilter === 'Images' &&
        resource.fileType?.startsWith('image/')) ||
      (activeFilter === 'Documents' &&
        resource.fileType !== 'application/pdf' &&
        !resource.fileType?.startsWith('image/')) ||
      (activeFilter === 'Bookmarks' &&
        bookmarks.includes(resource.id))

    return matchesSearch && matchesFilter
  })

  return (
    <div className="w-full text-white">
      <div className="mb-8">
        <h2 className="text-2xl font-semibold">
          Resource Library
        </h2>

        <p className="mt-2 text-sm text-[#aaa5c5]">
          Discover, share and organize your study materials.
        </p>
      </div>

      {/* Statistics */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            label: 'Total Resources',
            value: resources.length,
          },
          {
            label: 'My Uploads',
            value: resources.filter(
              (resource) => resource.ownerId === user?.uid
            ).length,
          },
          {
            label: 'Bookmarked',
            value: bookmarks.length,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-[#302e43] bg-[#1c1c2b] p-5"
          >
            <p className="text-sm text-[#aaa5c5]">
              {stat.label}
            </p>

            <h3 className="mt-3 text-2xl font-semibold">
              {stat.value}
            </h3>
          </div>
        ))}
      </div>

      {/* Search and Upload */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          placeholder="Search title, subject or description..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 rounded-lg border border-[#39364f] bg-[#1c1c2b] px-4 py-3 text-white outline-none focus:border-violet-500"
        />

        <button
          onClick={() => setShowUpload(true)}
          disabled={!user || profileLoading || !profile}
          className="rounded-lg bg-violet-600 px-5 py-3 font-medium text-white hover:bg-violet-700 disabled:opacity-50"
        >
          + Upload Resource
        </button>
      </div>

      {/* Existing resource filters */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          'All',
          'PDF',
          'Images',
          'Documents',
          'Bookmarks',
        ].map((filter) => (
          <button
            key={filter}
            onClick={() => setActiveFilter(filter)}
            className={`rounded-lg px-4 py-2 text-sm ${
              activeFilter === filter
                ? 'bg-violet-600 text-white'
                : 'bg-[#1c1c2b] text-[#aaa5c5] hover:bg-[#29263d]'
            }`}
          >
            {filter}
          </button>
        ))}
      </div>

      {/* Error message */}
      {error && (
        <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </p>
      )}

      {/* Resource list */}
      {loading ? (
        <p className="py-10 text-center text-[#aaa5c5]">
          Loading resources...
        </p>
      ) : filteredResources.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredResources.map((resource) => (
            <ResourceCard
              key={resource.id}
              resource={resource}
              isBookmarked={bookmarks.includes(resource.id)}
              onToggleBookmark={handleToggleBookmark}
              onDeleteResource={handleDeleteResource}
              canDelete={resource.ownerId === user?.uid}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-[#302e43] bg-[#1c1c2b] py-16 text-center">
          <p className="mb-3 text-4xl">📚</p>

          <h3 className="font-semibold">
            {resources.length === 0
              ? 'No resources yet'
              : 'No matching resources'}
          </h3>

          <p className="mt-2 text-sm text-[#aaa5c5]">
            {resources.length === 0
              ? 'Be the first to share a useful study resource.'
              : 'Try another search or filter.'}
          </p>
        </div>
      )}

      {/* Upload modal */}
      {showUpload && (
        <UploadResource
          profile={profile}
          onClose={() => setShowUpload(false)}
          onUpload={handleUpload}
        />
      )}
    </div>
  )
}
