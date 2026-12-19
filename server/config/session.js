const SESSION_COOKIE = "eln_session";
const REMEMBERED_SESSION_MS = 7 * 24 * 60 * 60 * 1000;

const sessionCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.SESSION_SAME_SITE || "lax",
  path: "/",
});

const setSessionCookie = (res, token, rememberMe) => {
  res.cookie(SESSION_COOKIE, token, {
    ...sessionCookieOptions(),
    ...(rememberMe ? { maxAge: REMEMBERED_SESSION_MS } : {}),
  });
};

const clearSessionCookie = (res) => {
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
};

module.exports = {
  SESSION_COOKIE,
  REMEMBERED_SESSION_MS,
  setSessionCookie,
  clearSessionCookie,
};
