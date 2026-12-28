import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'

export default function NewTicket() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Other')
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    api.get('/tickets/categories').then((r) => setCategories(r.data))
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const form = new FormData()
      form.append('title', title)
      form.append('description', description)
      form.append('category', category)
      files.forEach((f) => form.append('files', f))
      await api.post('/tickets', form)
      navigate('/tickets')
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : 'Could not create the ticket. Please check your details.')
    } finally {
      setLoading(false)
    }
  }

  const input =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-500'

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-xl font-semibold">Create Ticket</h1>
      <p className="mt-1 text-sm text-slate-500">
        Describe your problem. AI will suggest the category and priority automatically.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium">Subject</label>
          <input className={input} value={title} onChange={(e) => setTitle(e.target.value)}
                 required minLength={3} maxLength={200} placeholder="e.g. Payment done but order not confirmed" />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Description</label>
          <textarea className={input} rows={5} value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required minLength={10} placeholder="Explain what happened (at least 10 characters)" />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Category</label>
          <select className={input} value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Attachment (optional, up to 5 files)</label>
          <input type="file" multiple accept=".png,.jpg,.jpeg,.pdf,.txt,.docx"
                 onChange={(e) => setFiles([...e.target.files])}
                 className="block w-full text-sm text-slate-500 file:mr-4 file:rounded-xl file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-brand-600" />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button disabled={loading}
                className="rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
          {loading ? 'Submitting...' : 'Submit ticket'}
        </button>
      </form>
    </div>
  )
}