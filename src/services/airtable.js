const API_KEY = import.meta.env.VITE_AIRTABLE_API_KEY
const BASE_ID = import.meta.env.VITE_AIRTABLE_BASE_ID
const TABLE_ID = import.meta.env.VITE_AIRTABLE_TABLE_ID
const BASE_URL = `https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_ID)}`

const headers = {
  Authorization: `Bearer ${API_KEY}`,
  'Content-Type': 'application/json',
}

async function findTodaysRecord(engineerId, dateStr) {
  const formula = encodeURIComponent(`IS_SAME({Date},'${dateStr}','day')`)
  const res = await fetch(`${BASE_URL}?filterByFormula=${formula}&maxRecords=50`, { headers })
  if (!res.ok) return null
  const data = await res.json()
  return data.records?.find((r) => r.fields.Collaborator?.id === engineerId) ?? null
}

async function patchRecord(recordId, fields) {
  const res = await fetch(`${BASE_URL}/${recordId}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error?.message || `Airtable error ${res.status}`)
  }
  return res.json()
}

async function postRecord(fields) {
  const res = await fetch(BASE_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ fields }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error?.message || `Airtable error ${res.status}`)
  }
  return res.json()
}

export async function logDailySessions(engineerId, stopwatches) {
  const today = new Date()
  const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  const clientFields = {}
  for (const sw of stopwatches) {
    if (sw.elapsed > 0) clientFields[sw.client] = sw.elapsed
  }

  const fields = {
    Date: dateStr,
    Collaborator: { id: engineerId },
    ...clientFields,
  }

  async function attempt() {
    const existing = await findTodaysRecord(engineerId, dateStr)
    if (existing) {
      const accumulated = { ...clientFields }
      for (const [client, seconds] of Object.entries(accumulated)) {
        const prev = existing.fields[client]
        if (typeof prev === 'number') accumulated[client] = prev + seconds
      }
      return patchRecord(existing.id, accumulated)
    }
    return postRecord(fields)
  }

  try {
    const data = await attempt()
    return { success: true, data }
  } catch (err) {
    return { success: false, error: err.message }
  }
}
