import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { session, signIn, signOut } = useAuth();
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">⌁</span>
          <span>FIELDWORK</span>
        </Link>
        <nav className="topnav">
          <NavLink to="/" end>
            Khám phá
          </NavLink>
          <NavLink to="/dashboard">Đặt chỗ của tôi</NavLink>
        </nav>
        <div className="locale">VIETNAM · EN⌄</div>
        {session ? <button className="account-chip" onClick={() => void signOut()}><span className="avatar">{(session.user.user_metadata?.full_name || session.user.email || "U")[0].toUpperCase()}</span><span>{session.user.user_metadata?.full_name || session.user.email}</span></button> : <button className="sign-in-button" onClick={() => void signIn()}>Đăng nhập Google</button>}
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div><strong>FIELDWORK</strong><p>Small-group journeys through Vietnam, guided by people who know it best.</p></div><div><b>EXPLORE</b><span>Explore Tours</span><span>My Bookings</span></div><div><b>SUPPORT</b><span>Contact</span><span>Frequently Asked Questions</span></div><div><b>INFORMATION</b><span>Terms and Conditions</span><span>Privacy Policy</span></div>
      </footer>
    </div>
  );
}
