// A small stand-in for a teacher's browser.

/** Keeps cookies and follows redirects, the way a real browser does. */
export class Browser {
  cookies = new Map();
  lastCookieText = "";

  async fetch(address, options = {}) {
    const cookieText = [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    const response = await fetch(address, {
      ...options,
      headers: { ...options.headers, Cookie: cookieText },
      redirect: "manual",
    });

    for (const newCookie of response.headers.getSetCookie()) {
      const [, name, value] = newCookie.match(/^([^=]+)=([^;]*)/);
      this.lastCookieText = newCookie;
      if (value === "") {
        this.cookies.delete(name); // an empty value is how a server removes a cookie
      } else {
        this.cookies.set(name, value);
      }
    }
    return response;
  }

  /** Opens an address and follows every redirect. Returns the last address. */
  async follow(address) {
    const response = await this.fetch(address);
    const nextAddress = response.headers.get("Location");
    return nextAddress ? this.follow(new URL(nextAddress, address).href) : address;
  }

  /** Signs in as the account the Google stand-in is set to. */
  signIn(serverAddress) {
    return this.follow(`${serverAddress}/teacher/sign-in`);
  }

  /** Sends an object as JSON. */
  send(method, address, body, extraHeaders = {}) {
    return this.fetch(address, {
      method,
      headers: { "Content-Type": "application/json", ...extraHeaders },
      body: JSON.stringify(body),
    });
  }
}
