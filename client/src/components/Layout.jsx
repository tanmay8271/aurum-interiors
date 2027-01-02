import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { api } from "../api.js";
import { site, nav, allPages } from "../data/site.js";
import Chatbot from "./Chatbot.jsx";
import Seo from "./Seo.jsx";

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    api.wake(); // wake the backend if it is asleep
  }, []);

  useEffect(() => {
    // stop the page behind the open menu from scrolling
    const prev = document.body.style.overflow;
    if (open) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const linkClass = ({ isActive }) => (isActive ? "active" : undefined);

  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header className="site-header">
        <div className="wrap header-inner">
          <Link to="/" className="brand" aria-label={`${site.name}, home`}>
            <img className="brand-logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width="34" height="34" />
            Aurum
          </Link>
          <nav className="nav" aria-label="Main">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} className={linkClass}>
                {n.label}
              </NavLink>
            ))}
            <NavLink to="/contact" className="btn btn--ink">
              Get your estimate
            </NavLink>
          </nav>
          <button className="menu-btn" aria-expanded={open} aria-controls="drawer" onClick={() => setOpen((v) => !v)}>
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </header>
      <nav id="drawer" className="drawer" data-open={open} aria-label="Mobile">
        {allPages.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === "/"} className={linkClass}>
            {n.label}
          </NavLink>
        ))}
      </nav>

      <main id="main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <div className="footer-top">
            <div className="footer-brand">
              <div className="wordmark">
                <img src={`${import.meta.env.BASE_URL}logo-light.svg`} alt="" className="footer-logo" />
                Aurum
              </div>
              <p>Interior design for homes, apartments and commercial spaces in {site.city}.</p>
            </div>
            <nav className="footer-links" aria-label="Footer">
              {allPages.map((n) => (
                <Link key={n.to} to={n.to}>
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
          <p className="footer-note">
            {site.instagram && (
              <>
                <a href={site.instagram} target="_blank" rel="noopener noreferrer">
                  Instagram: aurum_interiors_hyd
                </a>{" "}
                &middot;{" "}
              </>
            )}
            Demo project by Tanmay Sharma. Images are AI-generated or illustrated concepts, and some content is sample
            content.
          </p>
        </div>
      </footer>
      <Seo />
      <Chatbot />
    </>
  );
}
