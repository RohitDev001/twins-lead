declare module '#app' {
  interface PageMeta {
    /** Page is only for signed-out visitors (login, password reset). */
    guestOnly?: boolean
    /** Public client page (report / redesign preview): open to everyone, signed in or not. */
    public?: boolean
    /** Permission required to open the page (UI only — the API enforces it too). */
    permission?: string
  }
}

export {}
