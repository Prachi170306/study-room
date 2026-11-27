
export default function ResourceCard({
  resource,
  isBookmarked,
  onToggleBookmark,
  onDeleteResource,
  canDelete = false,
}) {
  const isPDF =
    resource.fileType === 'application/pdf' ||
    resource.fileFormat === 'pdf'

  const handleOpen = () => {
    if (!resource.fileUrl) {
      alert('This resource is not available online.')
      return
    }

    window.open(resource.fileUrl, '_blank', 'noopener,noreferrer')
  }

  
  const handleDownload = async () => {
    if (!resource.fileUrl) {
      alert('Download link is unavailable.')
      return
    }

    try {
      const response = await fetch(resource.fileUrl)

      if (!response.ok) {
        throw new Error(`Download failed: ${response.status}`)
      }

      const blob = await response.blob()
      const downloadUrl = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = downloadUrl
      link.download =
        resource.fileName || resource.title || 'resource'

      document.body.appendChild(link)
      link.click()
      link.remove()

      URL.revokeObjectURL(downloadUrl)
    } catch (error) {
      console.error('Download failed:', error)
      alert('Unable to download this resource. Please try again.')
    }
  }


  return (
    <div className="rounded-2xl border border-[#39364f] bg-[#1c1c2b] p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-3xl">
          {isPDF ? '📄' : '🖼️'}
        </span>

        <button
          type="button"
          onClick={() => onToggleBookmark(resource.id)}
          className="rounded-lg border px-3 py-2 text-sm hover:bg-indigo-50"
        >
          {isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}
        </button>
      </div>

      <h3 className="font-bold text-white">
        {resource.title}
      </h3>

      <p className="mt-2 text-sm text-[#aaa5c5]">
        {resource.description || 'No description provided.'}
      </p>

      <p className="mt-4 truncate text-xs text-violet-400">
        {resource.fileName}
      </p>

      {resource.fileUrl && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleOpen}
            className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-semibold text-violet-400 hover:bg-indigo-100"
          >
            Open Resource
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-semibold text-violet-400 hover:bg-indigo-100"
          >
            ↓ Download Resource
          </button>
        </div>
      )}

      {!resource.fileUrl && (
        <p className="mt-3 text-xs text-yellow-400">
          This older resource is not available online.
        </p>
      )}

      {canDelete && (
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm('Are you sure you want to delete this resource?')
            ) {
              onDeleteResource(resource)
            }
          }}
          className="mt-3 rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
        >
          Delete
        </button>
      )}

      <div className="mt-4 border-t pt-4">
        <span className="text-xs text-[#aaa5c5]">
          {isPDF ? 'PDF Document' : 'Image Resource'}
        </span>
      </div>
    </div>
  )
}
