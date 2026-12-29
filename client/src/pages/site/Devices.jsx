// Devices.jsx — what works on which device, plus a live check of the visitor's own browser
import React, { useState } from 'react';
import { Page, Section, DataTable, Closing } from '../../components/site/Page';
import { Reveal } from '../../components/site/motion';
import { CheckCircle, WarningCircle } from '../../components/icons';
import { canShareScreen, canUseCamera } from '../../utils/capture';

const ROWS = [
  ['Computer, Chrome or Edge', 'Yes', 'Screen with sound, or camera', 'Yes'],
  ['Computer, Firefox', 'Yes', 'Screen without sound, or camera', 'Yes'],
  ['Mac, Safari', 'Yes', 'Screen without sound, or camera', 'Yes'],
  ['Android phone or tablet', 'Yes', 'Camera only', 'Yes, without screen sharing'],
  ['iPhone', 'Yes', 'Camera only', 'Yes, without screen sharing'],
  ['iPad', 'Yes', 'Camera only', 'Yes, without screen sharing'],
  ['TV', 'Connect a computer by HDMI', 'No', 'Not recommended'],
];

const DATA_USE = [['720p', '1.4 GB'], ['1080p', '2.7 GB'], ['1440p', '4.5 GB']];

const checkDevice = () => [
  [window.isSecureContext, 'Secure connection', 'Needed for the camera, sharing and encrypted chat', 'Open this site with https://'],
  ['RTCPeerConnection' in window, 'Watch and call', 'This browser can receive live video', 'Update this browser or use another one'],
  [canShareScreen(), 'Share a screen', 'You can host films from here', 'Not in this browser. Host from a computer'],
  [canUseCamera(), 'Camera and microphone', 'Available; you will be asked for permission', 'Not available in this browser'],
  [!!document.documentElement.requestFullscreen || 'webkitEnterFullscreen' in HTMLVideoElement.prototype, 'Full screen', 'The film can fill the screen', 'Not in this browser'],
  ['wakeLock' in navigator, 'Screen stays on', 'Your device will not go to sleep during the film', 'Raise the auto-lock time in your settings'],
];

export default function Devices() {
  const [checks] = useState(checkDevice);
  return (
    <Page
      title="Phones, tablets, laptops and TVs"
      lead="Everyone can watch on nearly anything with a current browser. Hosting a film takes a computer, because phones do not let websites capture the screen."
    >
      <Section title="This device" lead="Checked just now, in your browser. Nothing was sent anywhere.">
        <Reveal as="ul" className="checks">
          {checks.map(([ok, name, yes, no]) => (
            <li key={name} className={ok ? '' : 'no'}>
              {ok ? <CheckCircle size={22} weight="fill" aria-label="Works" /> : <WarningCircle size={22} weight="fill" aria-label="Does not work" />}
              <div><strong>{name}</strong><small>{ok ? yes : no}</small></div>
            </li>
          ))}
        </Reveal>
      </Section>

      <Section title="Every device">
        <DataTable label="What works on each device" head={['Device', 'Watch and chat', 'Host', 'Video calls']} rows={ROWS} />
      </Section>

      <Section title="Mobile data" lead="A film uses roughly this much for each person watching. Use Wi-Fi when you can.">
        <DataTable label="Data use by quality" head={['Quality the host picks', 'Up to, per hour']} rows={DATA_USE} />
      </Section>
      <Closing />
    </Page>
  );
}
