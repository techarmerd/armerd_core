// Vercel runs the whole Express app as one function. Same code as the Docker/Render server (src/index.js), without
// the listener, the timers and the web-file serving. Timed jobs come from Vercel Cron: see vercel.json.
//
// If the app can't start (almost always a missing or unsafe environment variable) every request gets a short JSON answer
// naming the problem, instead of Vercel's blank "FUNCTION_INVOCATION_FAILED" page. It lists setting names and rules only,
// never their values.
let handler;
try {
  handler = (await import('../src/app.js')).default;
} catch (e) {
  const problems = e?.problems?.length ? e.problems : [String(e?.message || e).split('\n')[0]];
  console.error('Armerd did not start:', problems.join(' | '));
  handler = (_req, res) => {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'The server did not start because of a configuration problem.', problems }));
  };
}
export default handler;
