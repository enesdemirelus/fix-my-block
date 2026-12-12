/** Demo/feature config. */
export const config = {
  /** Seconds before the emergency screen opens the SIMULATED call screen. */
  emergencyCountdownSeconds: 10,
  /**
   * Demo mode. When the countdown runs out we ONLY show a simulated call screen.
   * The app never dials a number by itself, in any mode. The "Call 911" button
   * opens the phone dialer with 911 filled in; the user must tap call themselves.
   */
  emergencyDemoMode: true,
  emergencyNumber: '911',
};
