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
      className={`relative flex flex-col border-r border-white/[0.06] bg-gray-950/80 backdrop-blur-xl transition-all duration-300 ease-in-out ${
        collapsed ? 'w-[72px]' : 'w-[260px]'
      }`}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 h-16 border-b border-white/[0.06]">
        <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        {!collapsed && (
          <div className="animate-fadeIn overflow-hidden">
            <h1 className="text-sm font-semibold text-white tracking-tight leading-tight">
              Competency
            </h1>
            <p className="text-[10px] text-gray-500 uppercase tracking-wider">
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
                  ? 'bg-indigo-500/10 text-indigo-400'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.04]'
              }`}
              title={collapsed ? item.label : undefined}
            >
              {/* Active indicator */}
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-indigo-500 shadow-lg shadow-indigo-500/50" />
              )}

              <Icon
                className={`flex-shrink-0 w-5 h-5 transition-colors duration-200 ${
                  isActive ? 'text-indigo-400' : 'text-gray-500 group-hover:text-gray-300'
                }`}
              />

              {!collapsed && (
                <div className="overflow-hidden animate-fadeIn">
                  <span className="text-sm font-medium">{item.label}</span>
                  {isActive && (
                    <p className="text-[11px] text-indigo-400/60 leading-tight mt-0.5">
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
          className="flex items-center justify-center w-full py-2 rounded-xl text-gray-500 hover:text-gray-300 hover:bg-white/[0.04] transition-all duration-200"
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
