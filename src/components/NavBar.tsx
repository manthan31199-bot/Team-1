import { Link, useRouterState } from "@tanstack/react-router";

interface NavItem {
  to: string;
  label: string;
  icon: string;
}

const navItems: NavItem[] = [
  { to: "/", label: "Home", icon: "🏠" },
  { to: "/health", label: "Health", icon: "💊" },
  { to: "/calendar", label: "Calendar", icon: "📅" },
  { to: "/care-log", label: "Care Log", icon: "📝" },
  { to: "/profile", label: "Profile", icon: "🐾" },
];

export function NavBar() {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 safe-area-bottom">
      <div className="flex items-center justify-around max-w-lg mx-auto">
        {navItems.map((item) => {
          const isActive =
            item.to === "/"
              ? currentPath === "/"
              : currentPath.startsWith(item.to);

          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center gap-0.5 py-2 px-3 min-w-0 transition-colors duration-150 ${
                isActive
                  ? "text-primary-500"
                  : "text-text-muted hover:text-text-secondary"
              }`}
            >
              <span className="text-xl leading-none">{item.icon}</span>
              <span
                className={`text-[10px] font-medium leading-tight ${
                  isActive ? "text-primary-500" : ""
                }`}
              >
                {item.label}
              </span>
              {isActive && (
                <span className="absolute bottom-0 w-8 h-0.5 bg-primary-500 rounded-full" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
