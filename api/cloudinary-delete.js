
import { initializeApp, getApps, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { v2 as cloudinary } from 'cloudinary'

function getFirebaseAdmin() {
  if (getApps().length > 0) {
    return getApps()[0]
  }

  const encodedCredentials =
    process.env.FIREBASE_SERVICE_ACCOUNT_BASE64

  if (!encodedCredentials) {
    throw new Error('Firebase Admin credentials are missing')
  }

  const serviceAccount = JSON.parse(
    Buffer.from(encodedCredentials, 'base64').toString('utf8')
  )

  return initializeApp({
    credential: cert(serviceAccount),
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Method not allowed',
    })
  }

  try {
    const app = getFirebaseAdmin()

    // Verify Firebase authentication.
    const authHeader = req.headers.authorization || ''

    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication required',
      })
    }

    const idToken = authHeader.slice(7)
    const decodedToken = await getAuth(app).verifyIdToken(idToken)
    const userId = decodedToken.uid

    // Validate resource ID.
    const { resourceId } = req.body || {}

    if (
      typeof resourceId !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,150}$/.test(resourceId)
    ) {
      return res.status(400).json({
        error: 'Invalid resource ID',
      })
    }

    // Load resource from Firestore.
    const db = getFirestore(app)
    const resourceRef = db.collection('resources').doc(resourceId)
    const resourceSnapshot = await resourceRef.get()

    if (!resourceSnapshot.exists) {
      return res.status(404).json({
        error: 'Resource not found',
      })
    }

    const resource = resourceSnapshot.data()

    // Verify ownership.
    if (resource.ownerId !== userId) {
      return res.status(403).json({
        error: 'You can only delete your own resources',
      })
    }

    if (resource.fileStorage !== 'cloudinary') {
      return res.status(400).json({
        error: 'This is not a Cloudinary resource',
      })
    }

    if (
      typeof resource.publicId !== 'string' ||
      !resource.publicId.trim()
    ) {
      return res.status(400).json({
        error: 'Cloudinary public ID is missing',
      })
    }

    if (!['image', 'raw'].includes(resource.resourceType)) {
      return res.status(400).json({
        error: 'Invalid Cloudinary resource type',
      })
    }

    // Configure Cloudinary.
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME
    const apiKey = process.env.CLOUDINARY_API_KEY
    const apiSecret = process.env.CLOUDINARY_API_SECRET

    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error('Cloudinary configuration is incomplete')
    }

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
    })

    // Delete the actual Cloudinary file.
    const result = await cloudinary.uploader.destroy(
      resource.publicId,
      {
        resource_type: resource.resourceType,
        type: 'upload',
      }
    )

    if (!['ok', 'not found'].includes(result.result)) {
      throw new Error('Cloudinary file deletion failed')
    }

    // Delete Firestore metadata after Cloudinary cleanup.
    await resourceRef.delete()

    return res.status(200).json({
      success: true,
      message: 'Resource deleted successfully',
    })
  } catch (error) {
    console.error('Cloudinary deletion error:', error)

    if (
      error.code === 'auth/id-token-expired' ||
      error.code === 'auth/argument-error' ||
      error.code === 'auth/invalid-id-token'
    ) {
      return res.status(401).json({
        error: 'Invalid or expired authentication token',
      })
    }

    return res.status(500).json({
      error: 'Unable to delete resource',
    })
  }
}
