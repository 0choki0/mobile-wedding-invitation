// Browser-only draft photos. These files are never uploaded or included in published invitations.
export type LocalGalleryPhoto = { id: string; file: Blob; slot?: number }
const databaseName = 'wedding-draft-gallery-local'
const storeName = 'photos'

function openGallery(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function readLocalGallery(): Promise<LocalGalleryPhoto[]> {
  const db = await openGallery()
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(storeName, 'readonly').objectStore(storeName).getAll()
      request.onsuccess = () => resolve(request.result as LocalGalleryPhoto[])
      request.onerror = () => reject(request.error)
    })
  } finally { db.close() }
}

export async function saveLocalGallery(photo: LocalGalleryPhoto): Promise<void> {
  const db = await openGallery()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite')
      transaction.objectStore(storeName).put(photo)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally { db.close() }
}

export async function deleteLocalGallery(id: string): Promise<void> {
  const db = await openGallery()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite')
      transaction.objectStore(storeName).delete(id)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally { db.close() }
}
