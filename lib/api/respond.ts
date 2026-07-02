import { NextResponse } from 'next/server';

// Standard JSON responses for the v1 API (matches contracts/openapi.yaml Error schema).

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function created<T>(data: T): NextResponse {
  return NextResponse.json(data, { status: 201 });
}

export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

export function fail(status: number, error: string, details?: string[]): NextResponse {
  return NextResponse.json({ error, ...(details ? { details } : {}) }, { status });
}

export const unauthorized = (): NextResponse => fail(401, 'Not signed in');
export const notFound = (): NextResponse => fail(404, 'Not found');
export const badRequest = (details?: string[]): NextResponse => fail(400, 'Invalid request', details);
export const serviceUnavailable = (): NextResponse =>
  fail(503, 'Backend not configured. Set Supabase env vars in .env.local (see .env.example).');
