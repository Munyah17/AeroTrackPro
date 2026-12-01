import {
  Activity,
  AlertTriangle,
  BadgeDollarSign,
  Bell,
  Building2,
  Car,
  CarFront,
  CreditCard,
  Database,
  Download,
  Droplets,
  FileText,
  Files,
  Fuel,
  Gauge,
  Globe,
  Handshake,
  HardDrive,
  Hexagon,
  History,
  Home,
  KeyRound,
  Laptop,
  LineChart,
  LifeBuoy,
  Lock,
  Mail,
  Map,
  MapPin,
  Megaphone,
  MessageSquare,
  MessageSquareHeart,
  Package,
  Palette,
  PanelsTopLeft,
  PawPrint,
  Radar,
  Radio,
  Route,
  Scale,
  Settings,
  Target,
  Shield,
  ShieldCheck,
  Smartphone,
  Users,
  UserCog,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string | number;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

/** Fleet application navigation (tracking-company customer view). */
export const FLEET_NAV: NavSection[] = [
  {
    items: [
      { label: "Dashboard", href: "/dashboard", icon: Home },
      { label: "Live Tracking", href: "/tracking", icon: Radar },
      { label: "Phone Trackers", href: "/phones", icon: Smartphone },
      { label: "Laptop Trackers", href: "/laptops", icon: Laptop },
      { label: "Vehicles", href: "/vehicles", icon: CarFront },
      { label: "Trips", href: "/trips", icon: Route },
      { label: "Alerts", href: "/alerts", icon: Bell },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Geofences", href: "/geofences", icon: Hexagon },
      { label: "Drivers", href: "/drivers", icon: Users },
      { label: "Maintenance", href: "/maintenance", icon: Wrench },
      { label: "Fuel & Coupons", href: "/fuel", icon: Fuel },
      { label: "Insurance", href: "/insurance", icon: ShieldCheck },
      { label: "Reports", href: "/reports", icon: LineChart },
    ],
  },
  {
    label: "Telematics",
    items: [
      { label: "Driving Behavior", href: "/behavior", icon: Gauge },
      { label: "Device Health", href: "/device-health", icon: Activity },
      { label: "Devices", href: "/devices", icon: Radio },
      { label: "App Trackers", href: "/devices/trackers", icon: Smartphone },
      { label: "Assets & Personal", href: "/assets", icon: PawPrint },
      { label: "Commands", href: "/commands", icon: Lock },
    ],
  },
  {
    label: "Workspace",
    items: [{ label: "Settings", href: "/settings", icon: Settings }],
  },
];

/** Master admin navigation — running the tracking business itself. */
export const ADMIN_NAV: NavSection[] = [
  {
    items: [{ label: "Overview", href: "/admin", icon: Home }],
  },
  {
    label: "Operations",
    items: [
      { label: "Live Operations", href: "/admin/operations", icon: Activity },
    ],
  },
  {
    label: "Network",
    items: [
      { label: "Organizations", href: "/admin/organizations", icon: Building2 },
      { label: "Partners & Installers", href: "/admin/partners", icon: Handshake },
      { label: "Fleet Access", href: "/admin/fleet-partnerships", icon: ShieldCheck },
    ],
  },
  {
    label: "Commercial",
    items: [
      { label: "Leads & Marketing", href: "/admin/marketing", icon: Target },
      { label: "Plans & Pricing", href: "/admin/plans", icon: BadgeDollarSign },
      { label: "Licenses", href: "/admin/licenses", icon: KeyRound },
      { label: "Quotations", href: "/admin/quotations", icon: FileText },
      { label: "Documents", href: "/admin/documents", icon: Files },
      { label: "Payments", href: "/admin/payments", icon: CreditCard },
      { label: "Billing", href: "/admin/billing", icon: Wallet },
    ],
  },
  {
    label: "Comms & Support",
    items: [
      { label: "Support Tickets", href: "/admin/tickets", icon: LifeBuoy },
      { label: "Announcements", href: "/admin/announcements", icon: Megaphone },
      { label: "Feedback", href: "/admin/feedback", icon: MessageSquareHeart },
      { label: "Terms & Conditions", href: "/admin/terms", icon: Scale },
    ],
  },
  {
    label: "People",
    items: [
      { label: "Staff", href: "/admin/staff", icon: UserCog },
      { label: "Users", href: "/admin/users", icon: Users },
      { label: "Roles & Permissions", href: "/admin/roles", icon: Shield },
    ],
  },
  {
    label: "Platform",
    items: [
      { label: "Devices", href: "/admin/devices", icon: Radio },
      { label: "Device Groups", href: "/admin/device-groups", icon: Package },
      { label: "Vehicle Database", href: "/admin/vehicle-database", icon: Car },
      { label: "API & Integration", href: "/admin/api", icon: Database },
      { label: "App Downloads", href: "/admin/downloads", icon: Download },
      { label: "Activity Logs", href: "/admin/activity", icon: History },
      { label: "Backup & Restore", href: "/admin/backup", icon: HardDrive },
      { label: "System Settings", href: "/admin/system", icon: Settings },
    ],
  },
  {
    label: "White Label & Content",
    items: [
      { label: "Branding", href: "/admin/branding", icon: Palette },
      { label: "Login Page", href: "/admin/login-page", icon: Smartphone },
      { label: "Domains", href: "/admin/domains", icon: Globe },
      { label: "Site Content", href: "/admin/site-content", icon: PanelsTopLeft },
      { label: "Email Templates", href: "/admin/email-templates", icon: Mail },
      { label: "SMS Gateway", href: "/admin/sms-gateway", icon: MessageSquare },
    ],
  },
];

export const NAV_META: Record<string, { title: string; subtitle?: string }> = {
  "/dashboard": { title: "Dashboard", subtitle: "Here's what's happening with your fleet today" },
  "/tracking": { title: "Live Tracking" },
  "/phones": { title: "Phone Tracking", subtitle: "Phones reporting through the Traccar Client app" },
  "/laptops": { title: "Laptop Tracking", subtitle: "Laptops reporting through the AeroTrack agent" },
  "/vehicles": { title: "Vehicles", subtitle: "View and manage all vehicles in your fleet" },
  "/trips": { title: "Trip History", subtitle: "Routes, duration and distance for every trip" },
  "/alerts": { title: "Alerts", subtitle: "Monitor alerts and notifications in real time" },
  "/geofences": { title: "Geofences", subtitle: "Create and manage zones to monitor movement" },
  "/drivers": { title: "Drivers", subtitle: "Manage drivers and vehicle assignments" },
  "/maintenance": { title: "Maintenance", subtitle: "Schedules, alerts and service history" },
  "/fuel": { title: "Fuel Monitoring", subtitle: "Levels, consumption, refills and theft detection" },
  "/insurance": { title: "Insurance", subtitle: "Policies, expiry alerts and marketplace" },
  "/reports": { title: "Reports", subtitle: "Generate detailed reports on your fleet" },
  "/behavior": { title: "Driving Behavior", subtitle: "Scoring, events and risk analysis" },
  "/device-health": { title: "Device Health", subtitle: "Connectivity, battery and SIM status" },
  "/devices": { title: "Devices", subtitle: "Tracking hardware, binding and configuration" },
  "/assets": { title: "Assets & Personal", subtitle: "Pets, kids, parcels, livestock and equipment" },
  "/commands": { title: "Remote Commands", subtitle: "Immobilization and device control" },
  "/settings": { title: "Settings" },
  "/reseller": { title: "Reseller Overview", subtitle: "Your tracking business" },
  "/reseller/clients": { title: "My Clients" },
  "/reseller/devices": { title: "Devices" },
  "/reseller/billing": { title: "Billing" },
  "/reseller/invoices": { title: "Invoices" },
  "/reseller/features": { title: "Add-on Features" },
  "/reseller/branding": { title: "Branding", subtitle: "Colour, logo, and name your clients see" },
  "/reseller/login-page": { title: "Login Page", subtitle: "Welcome text, layout, and background" },
  "/reseller/landing": { title: "Landing Templates", subtitle: "The public page on your domain" },
  "/reseller/domains": { title: "Domains", subtitle: "Free subdomain and custom CNAME" },
  "/reseller/sms": { title: "SMS Gateway", subtitle: "Send alerts under your sender name" },
  "/reseller/team": { title: "Team" },
  "/reseller/support": { title: "Support" },
  "/admin": { title: "Business Overview" },
  "/admin/operations": {
    title: "Live Operations",
    subtitle: "Cross-tenant fleet instruments — devices, positions and commands",
  },
  "/admin/partners": { title: "Partners & Installers", subtitle: "Onboard retailers and hardware installers" },
  "/admin/organizations": { title: "Organizations", subtitle: "Manage client organizations on the platform" },
  "/admin/fleet-partnerships": {
    title: "Fleet Access",
    subtitle: "Corporate fleet management is limited to Master Admin and people you delegate",
  },
  "/admin/branding": { title: "White Label Branding" },
  "/admin/login-page": { title: "Login Page Customization" },
  "/admin/domains": { title: "Domain Management" },
  "/admin/email-templates": { title: "Email Templates" },
  "/admin/sms-gateway": { title: "SMS Gateway" },
  "/admin/plans": { title: "Plans & Pricing" },
  "/admin/licenses": { title: "License Management" },
  "/admin/quotations": { title: "Quotations", subtitle: "Price proposals for new clients and partners" },
  "/admin/documents": { title: "Documents", subtitle: "Invoices, receipts, statements, BOQs, BOMs, waybills and transfer docs" },
  "/admin/payments": { title: "Payment History" },
  "/admin/billing": { title: "Billing" },
  "/admin/devices": { title: "Device Management" },
  "/admin/vehicle-database": { title: "Vehicle Database", subtitle: "Compatibility profiles shown on the public Installation Guide" },
  "/admin/site-content": { title: "Site Content", subtitle: "Landing-page hero slides" },
  "/admin/device-groups": { title: "Device Groups" },
  "/admin/users": { title: "User Management" },
  "/admin/roles": { title: "Roles & Permissions" },
  "/admin/api": { title: "API & Integration" },
  "/admin/downloads": {
    title: "App Downloads",
    subtitle: "PWA install funnel — visits, taps and confirmed installs",
  },
  "/admin/activity": { title: "Activity Logs" },
  "/admin/tickets": { title: "Support Tickets" },
  "/admin/announcements": { title: "Announcements" },
  "/admin/feedback": { title: "Feedback", subtitle: "Bugs, feature requests, praise and complaints" },
  "/admin/staff": { title: "Staff", subtitle: "Internal team operating the platform" },
  "/admin/terms": { title: "Terms & Conditions", subtitle: "Versioned legal documents" },
  "/admin/backup": { title: "Backup & Restore" },
  "/admin/system": { title: "System Settings" },
};

export { Map, MapPin, AlertTriangle, Droplets, FileText };
