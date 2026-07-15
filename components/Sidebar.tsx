'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Target,
  BookOpen,
  FileQuestion,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';

const navItems = [
  { href: '/targets', label: 'Đối tượng', icon: Target, description: 'Quản lý vị trí đánh giá' },
  { href: '/framework', label: 'Khung năng lực', icon: BookOpen, description: 'Groups & Competencies' },
  { href: '/question-sets', label: 'Bộ câu hỏi', icon: FileQuestion, description: 'Tạo & quản lý câu hỏi' },
  { href: '/grading', label: 'Chấm điểm', icon: ClipboardCheck, description: 'Import & chấm tự động' },
];

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`relative flex flex-col border-r border-slate-200 bg-white transition-all duration-300 ease-in-out ${
        collapsed ? 'w-[72px]' : 'w-[260px]'
      }`}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-200">
        <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/10">
          <Sparkles className="w-5 h-5 text-white animate-pulse" />
        </div>
        {!collapsed && (
          <div className="animate-fadeIn overflow-hidden">
            <h1 className="text-sm font-bold text-slate-800 tracking-tight leading-tight">
              Competency
            </h1>
            <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
              Assessment Tool
            </p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 ${
                isActive
                  ? 'bg-indigo-500/10 text-indigo-600 font-semibold'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
              title={collapsed ? item.label : undefined}
            >
              {/* Active indicator */}
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-indigo-500 shadow-lg shadow-indigo-500/30" />
              )}

              <Icon
                className={`flex-shrink-0 w-5 h-5 transition-colors duration-200 ${
                  isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                }`}
              />

              {!collapsed && (
                <div className="overflow-hidden animate-fadeIn">
                  <span className="text-sm font-medium">{item.label}</span>
                  {isActive && (
                    <p className="text-[11px] text-indigo-500/70 leading-tight mt-0.5">
                      {item.description}
                    </p>
                  )}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Collapse Toggle */}
      <div className="px-3 pb-4">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center justify-center w-full py-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all duration-200"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4 mr-2" />
              <span className="text-xs">Thu gọn</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
