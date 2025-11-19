import React, { useState } from 'react';
import { Link, useLocation, Outlet } from 'react-router-dom';
import { User } from '../types';
import {
  LayoutDashboard,
  UploadCloud,
  Users,
  PieChart,
  LogOut,
  Database,
  Activity,
  Menu,
  X
} from 'lucide-react';

interface LayoutProps {
  user: User;
  onLogout: () => void;
}

const LOGO_URL = "https://cdn.prod.website-files.com/635b136ad9dc07c8ea095fdb/6734c390a167ec14434b314a_LeadMaker%20Vector%20Logo-01%20-%20Copy-p-500.png";

export const Layout: React.FC<LayoutProps> = ({ user, onLogout }) => {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path;
  const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);

  const NavItem = ({ to, icon: Icon, label }: { to: string, icon: any, label: string }) => (
    <Link
      to={to}
      onClick={() => setIsMobileMenuOpen(false)}
      className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
        isActive(to)
          ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/20'
          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
      }`}
    >
      <Icon size={20} />
      {label}
    </Link>
  );

  return (
    <div className="flex h-screen bg-slate-900">
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 z-50">
        <img src={LOGO_URL} alt="LeadMaker Logo" className="h-8" />
        <button onClick={toggleMobileMenu} className="text-slate-400 hover:text-white">
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`
          fixed lg:static inset-y-0 left-0 z-40
          w-64 bg-slate-900 border-r border-slate-800
          transform transition-transform duration-300 ease-in-out
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          flex flex-col
        `}
      >
        <div className="p-6 border-b border-slate-800 hidden lg:block">
          <img src={LOGO_URL} alt="LeadMaker Logo" className="h-10 mx-auto" />
        </div>

        <nav className="flex-1 p-4 space-y-2 mt-16 lg:mt-0 overflow-y-auto">
          <NavItem to="/dashboard" icon={LayoutDashboard} label="Dashboard" />
          <NavItem to="/csv-upload" icon={UploadCloud} label="CSV Upload" />
          <NavItem to="/distribution" icon={PieChart} label="Distribution" />
          <NavItem to="/admin-agents" icon={Users} label="Manage Agents" />
          <NavItem to="/quality-control" icon={Activity} label="Quality Control" />
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="mb-3 px-4 py-2 bg-slate-800 rounded-lg">
            <div className="text-xs text-slate-400 mb-1">Signed in as</div>
            <div className="text-sm text-white font-medium truncate">{user.fullName}</div>
            <div className="text-xs text-slate-400 truncate">{user.email}</div>
          </div>

          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <LogOut size={20} />
            Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto mt-16 lg:mt-0">
        <Outlet />
      </div>
    </div>
  );
};
