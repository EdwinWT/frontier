import { Link, Outlet } from 'react-router-dom'

export default function Layout() {
  return (
    <>
      <Link to="/">
        <h1>Frontier</h1>
      </Link>
      <Outlet /> {/* the current page renders here */}
    </>
  )
}
