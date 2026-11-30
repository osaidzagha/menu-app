// All user-facing text lives here (never hardcode strings in components),
// so adding Arabic later is a small job. See SPEC.md section 2.
export const strings = {
  appName: "menu-app",
  home: {
    tagline: "QR table ordering for restaurants and cafes.",
    signIn: "Staff sign in",
  },
  login: {
    title: "Sign in",
    subtitle: "Use the account your restaurant gave you.",
    email: "Email",
    password: "Password",
    submit: "Sign in",
    submitting: "Signing in...",
    missing: "Enter your email and password.",
    invalid: "Wrong email or password.",
  },
  nav: {
    orders: "Orders",
    restaurants: "Restaurants",
    signOut: "Sign out",
  },
  roles: {
    super_admin: "Platform admin",
    owner: "Owner",
    staff: "Staff",
  },
  orders: {
    title: "Orders",
    comingSoon: "The live orders board arrives in a later phase.",
  },
  admin: {
    title: "Restaurants",
    comingSoon: "Restaurant management arrives in a later phase.",
  },
  loading: "Loading...",
} as const;
