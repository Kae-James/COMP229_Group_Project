import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { asList } from '../api.js'
import { useAuth } from '../context/AuthContext.jsx'

function newest(list) {
  return [...list].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3)
}

function formatDate(value) {
  return new Date(value).toLocaleDateString()
}

export default function Home() {
  const { user } = useAuth()
  const [recent, setRecent] = useState(null)

  // Only logged-in users get the recent records section.
  useEffect(() => {
    if (!user) {
      setRecent(null)
      return
    }
    async function load() {
      try {
        const [workouts, sleep, meals, goals] = await Promise.all([
          api.get('/workouts'),
          api.get('/sleep'),
          api.get('/meals'),
          api.get('/goals'),
        ])
        setRecent({
          workouts: newest(asList(workouts.data)),
          sleep: newest(asList(sleep.data)),
          meals: newest(asList(meals.data)),
          goals: asList(goals.data).filter((goal) => goal.status === 'active').slice(0, 3),
        })
      } catch {
        setRecent({ workouts: [], sleep: [], meals: [], goals: [], failed: true })
      }
    }
    load()
  }, [user])

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div>
            <img className="hero-logo" src="/logo.png" alt="Powerpuff Girls and Spiderman team logo" />
            <span className="hero-kicker">Welcome to Active Era</span>
            <h1>Your fitness, all in one place.</h1>
            <p className="hero-sub">
              Track your workouts, sleep and meals, set goals and see how far you have come.
            </p>
            <p className="hero-sub">New in Release 2: My Profile, a live dashboard and your data saved in the cloud.</p>
            <div className="button-row">
              {user ? (
                <Link className="button primary" to="/dashboard">Go to dashboard</Link>
              ) : (
                <>
                  <Link className="button primary" to="/register">Sign up</Link>
                  <Link className="button" to="/login">Sign in</Link>
                </>
              )}
            </div>
          </div>

          <div className="hero-panel" aria-hidden="true">
            <h2>A day in Active Era</h2>
            <div className="panel-row"><span>Morning run</span><span>35 min</span></div>
            <div className="panel-row"><span>Sleep last night</span><span>7.5 hrs</span></div>
            <div className="panel-row"><span>Lunch</span><span>520 cal</span></div>
            <div className="panel-row"><span>Weekly goal</span><span>3 of 4</span></div>
          </div>
        </div>
      </section>

      {user && recent && (
        <section className="section">
          <h2>Your recent activity</h2>
          {recent.failed && <p className="error" role="alert">Could not load your recent records.</p>}

          <div className="card-grid">
            <article className="card">
              <h3>Workouts</h3>
              {recent.workouts.length === 0 ? <p>No workouts yet.</p> : (
                <ul>
                  {recent.workouts.map((w) => (
                    <li key={w._id}>{formatDate(w.date)}: {w.exerciseType}, {w.durationMinutes} min</li>
                  ))}
                </ul>
              )}
              <Link to="/workouts">See all workouts</Link>
            </article>

            <article className="card">
              <h3>Sleep</h3>
              {recent.sleep.length === 0 ? <p>No sleep records yet.</p> : (
                <ul>
                  {recent.sleep.map((s) => (
                    <li key={s._id}>{formatDate(s.date)}: {s.hoursSlept} hours</li>
                  ))}
                </ul>
              )}
              <Link to="/sleep">See all sleep</Link>
            </article>

            <article className="card">
              <h3>Meals</h3>
              {recent.meals.length === 0 ? <p>No meals yet.</p> : (
                <ul>
                  {recent.meals.map((m) => (
                    <li key={m._id}>{formatDate(m.date)}: {m.mealType}, {m.calories} cal</li>
                  ))}
                </ul>
              )}
              <Link to="/food">See all meals</Link>
            </article>

            <article className="card">
              <h3>Active goals</h3>
              {recent.goals.length === 0 ? <p>No active goals.</p> : (
                <ul>
                  {recent.goals.map((g) => (
                    <li key={g._id}>{g.title} ({g.targetValue} {g.unit})</li>
                  ))}
                </ul>
              )}
              <Link to="/goals">See all goals</Link>
            </article>
          </div>
        </section>
      )}
    </>
  )
}
