export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new HttpError(400, msg, details);
export const notFound = (what = 'Not found') => new HttpError(404, what);
export const forbidden = (msg = 'You do not have access to this') => new HttpError(403, msg);

// Parse a request body (or query) with a zod schema, throwing a readable 400.
export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    const first = r.error.issues[0];
    const where = first.path.length ? first.path.join('.') + ': ' : '';
    throw badRequest(where + first.message, r.error.issues);
  }
  return r.data;
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'That already exists (' + (err.meta?.target || 'unique field') + ')' });
  }
  if (err?.code === 'P2025') {
    return res.status(404).json({ error: 'Record not found' });
  }
  req.log?.error({ err }, 'unhandled error') ?? console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
}
