// Saudvex — inline SVG icon set (stroke-based, inherits currentColor).
import React from 'react';

const S = ({ children, size = 20, fill = 'none', ...rest }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={fill}
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
);

export const Sun = (p) => (
  <S {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </S>
);
export const Moon = (p) => (
  <S {...p}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </S>
);
export const Cart = (p) => (
  <S {...p}>
    <circle cx="9" cy="20" r="1.4" />
    <circle cx="18" cy="20" r="1.4" />
    <path d="M2 3h2.2l2.3 12.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.6L21 7H5" />
  </S>
);
export const User = (p) => (
  <S {...p}>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
  </S>
);
export const Menu = (p) => (
  <S {...p}>
    <path d="M3 6h18M3 12h18M3 18h18" />
  </S>
);
export const Close = (p) => (
  <S {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </S>
);
export const Shield = (p) => (
  <S {...p}>
    <path d="M12 3l8 3v6c0 5-3.4 8.2-8 9.5C7.4 20.2 4 17 4 12V6z" />
    <path d="M9 12l2 2 4-4" />
  </S>
);
export const Truck = (p) => (
  <S {...p}>
    <path d="M3 6h11v10H3zM14 9h4l3 3v4h-7" />
    <circle cx="7" cy="18" r="1.6" />
    <circle cx="17.5" cy="18" r="1.6" />
  </S>
);
export const Vault = (p) => (
  <S {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="12" cy="12" r="4" />
    <path d="M12 8v1.5M12 14.5V16M8 12h1.5M14.5 12H16" />
  </S>
);
export const Check = (p) => (
  <S {...p}>
    <path d="M4 12.5l5 5L20 6.5" />
  </S>
);
export const ChevronRight = (p) => (
  <S {...p}>
    <path d="M9 5l7 7-7 7" />
  </S>
);
export const ChevronDown = (p) => (
  <S {...p}>
    <path d="M6 9l6 6 6-6" />
  </S>
);
export const ArrowRight = (p) => (
  <S {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </S>
);
export const Send = (p) => (
  <S {...p}>
    <path d="M22 2L11 13" />
    <path d="M22 2l-7 20-4-9-9-4 20-7z" />
  </S>
);
export const Chat = (p) => (
  <S {...p}>
    <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5z" />
  </S>
);
export const Plus = (p) => (
  <S {...p}>
    <path d="M12 5v14M5 12h14" />
  </S>
);
export const Minus = (p) => (
  <S {...p}>
    <path d="M5 12h14" />
  </S>
);
export const Search = (p) => (
  <S {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.2-3.2" />
  </S>
);
export const Lock = (p) => (
  <S {...p}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </S>
);
export const Doc = (p) => (
  <S {...p}>
    <path d="M7 3h7l5 5v13H7z" />
    <path d="M14 3v5h5M9.5 13h5M9.5 16.5h5" />
  </S>
);
export const Bell = (p) => (
  <S {...p}>
    <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6z" />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </S>
);
export const Refresh = (p) => (
  <S {...p}>
    <path d="M20 11a8 8 0 0 0-14-4.5L4 8" />
    <path d="M4 4v5h5M4 13a8 8 0 0 0 14 4.5L20 16" />
    <path d="M20 20v-5h-5" />
  </S>
);
export const Scale = (p) => (
  <S {...p}>
    <path d="M12 3v18M7 21h10M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0zM5 7h14M8 7l4-4 4 4" />
  </S>
);
export const Coin = (p) => (
  <S {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5v9M9.6 9.6h3.6a1.8 1.8 0 0 1 0 3.6H9.6h4.3" />
  </S>
);
export const Bar = (p) => (
  <S {...p}>
    <path d="M5 8.5l7-3 7 3-7 3z" />
    <path d="M5 12.5l7 3 7-3M5 16.5l7 3 7-3" />
  </S>
);
export const Globe = (p) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </S>
);
export const Trend = (p) => (
  <S {...p}>
    <path d="M3 17l6-6 4 4 8-8" />
    <path d="M21 7h-5M21 7v5" />
  </S>
);
export const Headset = (p) => (
  <S {...p}>
    <path d="M4 13a8 8 0 0 1 16 0" />
    <rect x="3" y="13" width="4" height="6" rx="1.5" />
    <rect x="17" y="13" width="4" height="6" rx="1.5" />
    <path d="M20 19a4 4 0 0 1-4 3h-2" />
  </S>
);
export const Copy = (p) => (
  <S {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </S>
);
export const Info = (p) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </S>
);
export const Wallet = (p) => (
  <S {...p}>
    <rect x="3" y="6" width="18" height="13" rx="2.5" />
    <path d="M3 10h18M16 14h2" />
  </S>
);
export const Activity = (p) => (
  <S {...p}>
    <path d="M3 12h4l3 8 4-16 3 8h4" />
  </S>
);
export const Grid = (p) => (
  <S {...p}>
    <rect x="4" y="4" width="7" height="7" rx="1.5" />
    <rect x="13" y="4" width="7" height="7" rx="1.5" />
    <rect x="4" y="13" width="7" height="7" rx="1.5" />
    <rect x="13" y="13" width="7" height="7" rx="1.5" />
  </S>
);
export const Logout = (p) => (
  <S {...p}>
    <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4" />
    <path d="M10 12H3M7 8l-4 4 4 4" />
  </S>
);
export const Bolt = (p) => (
  <S {...p}>
    <path d="M13 3L5 13h6l-1 8 8-10h-6z" />
  </S>
);
export const Upload = (p) => (
  <S {...p}>
    <path d="M12 16V4M8 8l4-4 4 4" />
    <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
  </S>
);
export const Image = (p) => (
  <S {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.6" />
    <path d="M21 16l-4.5-4.5L7 21" />
  </S>
);
export const Eye = (p) => (
  <S {...p}>
    <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
    <circle cx="12" cy="12" r="2.6" />
  </S>
);
export const EyeOff = (p) => (
  <S {...p}>
    <path d="M3 3l18 18" />
    <path d="M10.6 6.2A9.9 9.9 0 0 1 12 6.1c6.5 0 10 5.9 10 5.9a17.4 17.4 0 0 1-3.3 3.8" />
    <path d="M6.2 6.6A17 17 0 0 0 2 12s3.5 5.9 10 5.9a9.9 9.9 0 0 0 3.4-.6" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </S>
);
export const Camera = (p) => (
  <S {...p}>
    <path d="M4 8h2.4l1.4-2.2h8.4L17.6 8H20a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
    <circle cx="12" cy="13" r="3.3" />
  </S>
);

const ICONS = { Sun, Moon, Cart, User, Menu, Close, Shield, Truck, Vault, Check, ChevronRight, ChevronDown, ArrowRight, Plus, Minus, Search, Lock, Doc, Bell, Refresh, Scale, Coin, Bar, Globe, Trend, Headset, Copy, Info, Wallet, Activity, Grid, Logout, Bolt, Upload, Image, Eye, EyeOff, Camera };

export default ICONS;
