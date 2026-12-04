import { useEffect, useState } from 'react'
import api, { errorMessage } from '../api.js'
import { useAuth } from '../context/AuthContext.jsx'

export default function Profile() {
  const { user, updateUser } = useAuth()
  const [formData, setFormData] = useState({ name: '', email: '' })
  const [joined, setJoined] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // Read: load the signed-in user's own record.
  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/users/${user._id}`)
        const data = res.data.user || res.data
        setFormData({ name: data.name || '', email: data.email || '' })
        const created = data.createdAt || data.created
        setJoined(created ? new Date(created).toLocaleDateString() : '')
      } catch (err) {
        setError(errorMessage(err))
      }
    }
    load()
  }, [user._id])

  function handleChange(event) {
    const { name, value } = event.target
    setFormData({ ...formData, [name]: value })
  }

  // Update: save the new name and email.
  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      await api.put(`/users/${user._id}`, formData)
      updateUser(formData)
      setMessage('Your profile was updated.')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <section className="section narrow">
      <h1>My Profile</h1>

      {message && <p className="notice" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <form className="card form" onSubmit={handleSubmit}>
        <label>
          Name
          <input name="name" value={formData.name} onChange={handleChange} required />
        </label>
        <label>
          Email address
          <input type="email" name="email" value={formData.email} onChange={handleChange} required />
        </label>

        <p className="profile-meta">
          Role: <strong>{user.role}</strong>
          {joined && <> &middot; Date joined: <strong>{joined}</strong></>}
        </p>

        <button className="button primary" type="submit">Save changes</button>
      </form>
    </section>
  )
}
