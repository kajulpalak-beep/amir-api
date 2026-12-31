import { NextResponse } from 'next/server';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: 'YouTube downloader API',
      endpoints: {
        info: '/api/info?url=<youtube-link>[&1080|&720|&480|&360|&audio]',
        download: '/api/download?url=<youtube-link>&<quality>',
      },
      qualities: {
        video: ['&1080', '&720', '&480', '&360', '&240', '&144', '&best'],
        audio: ['&audio (M4A)', '&opus'],
        default: 'no quality param = best available (always with audio)',
        note: 'Every video quality is merged with audio by snapyt\'s own server-side combine — no ffmpeg is used or shipped in this project.',
      },
      examples: [
        '/api/info?url=https://youtu.be/NdjtwZ4GSl0',
        '/api/download?url=https://youtu.be/NdjtwZ4GSl0&1080',
        '/api/download?url=https://youtu.be/NdjtwZ4GSl0&720',
        '/api/download?url=https://youtu.be/NdjtwZ4GSl0&audio',
      ],
    },
    { headers: CORS },
  );
}
