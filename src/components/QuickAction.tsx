import type { ReactNode } from "react";

interface QuickActionProps {
  icon: string;
  label: string;
  onClick?: () => void;
  color?: "green" | "orange" | "blue" | "red" | "purple";
}

const colorClasses: Record<string, string> = {
  green: "bg-primary-50 text-primary-600 group-hover:bg-primary-100",
  orange: "bg-accent-50 text-accent-500 group-hover:bg-accent-100",
  blue: "bg-blue-50 text-blue-600 group-hover:bg-blue-100",
  red: "bg-red-50 text-danger group-hover:bg-red-100",
  purple: "bg-purple-50 text-purple-600 group-hover:bg-purple-100",
};

export function QuickAction({
  icon,
  label,
  onClick,
  color = "green",
}: QuickActionProps) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col items-center gap-2 p-3 rounded-xl transition-colors duration-150 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
    >
      <span
        className={`flex items-center justify-center w-12 h-12 rounded-xl text-2xl transition-colors duration-150 ${colorClasses[color]}`}
      >
        {icon}
      </span>
      <span className="text-xs font-medium text-text-secondary group-hover:text-text-primary text-center leading-tight">
        {label}
      </span>
    </button>
  );
}
