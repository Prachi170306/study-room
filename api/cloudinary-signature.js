
import { initializeApp, getApps, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { v2 as cloudinary } from 'cloudinary'
import { randomUUID } from 'node:crypto'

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

    // Validate file type.
    const { fileType } = req.body || {}

    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
    ]

    if (!allowedTypes.includes(fileType)) {
      return res.status(400).json({
        error: 'Unsupported file type',
      })
    }

    // Check Cloudinary configuration.
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME
    const apiKey = process.env.CLOUDINARY_API_KEY
    const apiSecret = process.env.CLOUDINARY_API_SECRET
    const uploadPreset = 'studysphere_resources_signed'

    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error('Cloudinary configuration is incomplete')
    }

    // Generate a unique public ID.
    const fileId = randomUUID()

    // Raw PDF public IDs include the file extension.
    const publicId =
      fileType === 'application/pdf'
        ? `${fileId}.pdf`
        : fileId

    const folder = `studysphere_resources/${userId}`
    const timestamp = Math.floor(Date.now() / 1000)

    // Sign the exact upload parameters.
    const paramsToSign = {
      timestamp,
      folder,
      public_id: publicId,
      upload_preset: uploadPreset,
    }

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      apiSecret
    )

    return res.status(200).json({
      signature,
      timestamp,
      apiKey,
      cloudName,
      folder,
      publicId,
      uploadPreset,
      resourceType:
        fileType === 'application/pdf' ? 'raw' : 'image',
    })
  } catch (error) {
    console.error('Cloudinary signature error:', error)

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
      error: 'Unable to generate upload signature',
    })
  }
}
