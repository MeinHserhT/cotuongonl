import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};
export const contentType = 'image/png';

const iansuiFont = readFileSync(path.join(process.cwd(), 'public/fonts/iansui-icon.ttf'));

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#5C3A21',
          borderRadius: '90px',
          border: '8px solid #C89D66',
          color: '#FDF6E9',
          fontSize: '104px',
          fontWeight: 400,
          fontFamily: 'Iansui',
          lineHeight: 1,
        }}
      >
        將
      </div>
    ),
    {
      ...size,
      fonts: [
        {
          name: 'Iansui',
          data: iansuiFont,
          weight: 400,
          style: 'normal',
        },
      ],
    }
  );
}
