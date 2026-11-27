
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore'

import { ref, deleteObject } from 'firebase/storage'
import { auth, db, storage } from '../../../firebase'

const resourcesCollection = collection(db, 'resources')

// Keep IndexedDB support for resources uploaded by the older system.
const DB_NAME = 'studysphere-resources'
const STORE_NAME = 'files'

const openResourceDB = () =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)

    request.onupgradeneeded = () => {
      const database = request.result

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

export const getResourceFile = async (id) => {
  const database = await openResourceDB()

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly')
    const request = transaction.objectStore(STORE_NAME).get(id)

    request.onsuccess = () => {
      database.close()
      resolve(request.result?.blob || null)
    }

    request.onerror = () => {
      database.close()
      reject(request.error)
    }
  })
}

const deleteLocalFile = async (id) => {
  if (!id) return

  const database = await openResourceDB()

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).delete(id)

    transaction.oncomplete = () => {
      database.close()
      resolve()
    }

    transaction.onerror = () => {
      database.close()
      reject(transaction.error)
    }

    transaction.onabort = () => {
      database.close()
      reject(transaction.error)
    }
  })
}

// Subscribe to all shared resources.
export const subscribeToResources = (onData, onError) => {
  const q = query(
    resourcesCollection,
    orderBy('createdAt', 'desc')
  )

  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }))
      )
    },
    onError
  )
}

// Upload a file using a server-generated Cloudinary signature.
const uploadToCloudinary = async (file, user) => {
  const idToken = await user.getIdToken()

  const signatureResponse = await fetch('/api/cloudinary-signature', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      fileType: file.type,
    }),
  })

  const signatureData = await signatureResponse.json()

  if (!signatureResponse.ok) {
    throw new Error(
      signatureData.error || 'Unable to prepare file upload.'
    )
  }

  const {
    signature,
    timestamp,
    apiKey,
    cloudName,
    folder,
    publicId,
    uploadPreset,
    resourceType,
  } = signatureData

  const formData = new FormData()

  formData.append('file', file)
  formData.append('api_key', apiKey)
  formData.append('timestamp', timestamp)
  formData.append('signature', signature)
  formData.append('folder', folder)
  formData.append('public_id', publicId)
  formData.append('upload_preset', uploadPreset)

  const uploadResponse = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
    {
      method: 'POST',
      body: formData,
    }
  )

  const uploadData = await uploadResponse.json()

  if (!uploadResponse.ok) {
    throw new Error(
      uploadData.error?.message || 'Cloudinary upload failed.'
    )
  }

  return {
    fileUrl: uploadData.secure_url,
    publicId: uploadData.public_id,
    resourceType: uploadData.resource_type,
    fileFormat: uploadData.format || '',
  }
}

// Add a new resource.
export const addResource = async ({
  title,
  description,
  file,
  year,
  branch,
  section,
  subject,
}) => {
  const user = auth.currentUser

  if (!user) {
    throw new Error('Please sign in before uploading.')
  }

  if (!file) {
    throw new Error('Please select a file.')
  }

  if (!year || !branch || !section || !subject) {
    throw new Error('Please provide all academic details.')
  }

  if (!title?.trim()) {
    throw new Error('Please enter a resource title.')
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('File size must be below 10 MB.')
  }

  const uploadedFile = await uploadToCloudinary(file, user)

  const resource = {
    title: title.trim(),
    description: description?.trim() || '',

    year,
    branch,
    section: section.trim(),
    subject,

    fileUrl: uploadedFile.fileUrl,
    publicId: uploadedFile.publicId,
    resourceType: uploadedFile.resourceType,
    fileFormat: uploadedFile.fileFormat,

    fileName: file.name,
    fileType: file.type,
    fileStorage: 'cloudinary',

    ownerId: user.uid,
    uploaderName:
      user.displayName || user.email?.split('@')[0] || 'Student',

    createdAt: serverTimestamp(),
  }

  const result = await addDoc(resourcesCollection, resource)

  return {
    id: result.id,
    ...resource,
    createdAt: new Date().toISOString(),
  }
}

// Delete a resource.
export const deleteResource = async (resource) => {
  const user = auth.currentUser

  if (!user || resource.ownerId !== user.uid) {
    throw new Error('You can only delete your own resources.')
  }

  // Cloudinary files must be deleted through the authenticated backend.
  if (resource.fileStorage === 'cloudinary') {
    const idToken = await user.getIdToken()

    const response = await fetch('/api/cloudinary-delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        resourceId: resource.id,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Unable to delete resource.')
    }

    return
  }

  // Legacy IndexedDB resource.
  if (resource.fileStorage === 'indexeddb') {
    await deleteDoc(doc(db, 'resources', resource.id))

    if (resource.fileId) {
      await deleteLocalFile(resource.fileId).catch((error) => {
        console.error('Local file cleanup failed:', error)
      })
    }

    return
  }

  // Legacy Firebase Storage resource.
  if (resource.filePath) {
    await deleteObject(ref(storage, resource.filePath))
  }

  await deleteDoc(doc(db, 'resources', resource.id))
}
