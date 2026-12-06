import React, {useEffect, useState} from 'react';
import {AbsoluteFill, useDelayRender} from 'remotion';
import '@fontsource/dm-serif-text/latin-400.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-600.css';
import './slides.css';

function Slide({className, children}) {
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender('Load slide fonts'));

  useEffect(() => {
    Promise.all([
      document.fonts.load('400 48px "DM Serif Text"'),
      document.fonts.load('400 48px "DM Sans"'),
      document.fonts.load('600 48px "DM Sans"'),
    ]).then(() => continueRender(handle), cancelRender);
  }, [handle, continueRender, cancelRender]);

  return <AbsoluteFill className={'slide ' + className}>{children}</AbsoluteFill>;
}

function Welcome() {
  return (
    <Slide className="welcome">
      <h1><span>Welcome to </span><strong>Tabby</strong></h1>
      <p className="pitch">An AI purchasing agent that checks every invoice before paying.</p>
      <p className="promise">The AI reasons, code enforces the limits.</p>
    </Slide>
  );
}

function About() {
  return (
    <Slide className="about">
      <h1>About us</h1>
      <p className="name">Maajid.</p>
      <p className="work">Builder of AI agents and open source dev tools.</p>
      <p className="motive">Built Tabby for ETHGlobal Agentic Markets because AI agents that spend money need <strong>hard limits.</strong></p>
    </Slide>
  );
}

const partners = [
  ['ENS', 'finds the seller.'],
  ['Uniswap', 'funds the shortfall.'],
  ['Bloxchain', 'enforces account rules.'],
  ['Fireworks', 'runs the reasoning.'],
];

function Closing() {
  return (
    <Slide className="closing">
      <h1>How Tabby works</h1>
      <dl>{partners.map(([name, role]) => (
        <div key={name}><dt>{name}</dt><dd>{role}</dd></div>
      ))}</dl>
      <footer>
        <a href="https://github.com/maajidify/tabby">https://github.com/maajidify/tabby</a>
        <a href="https://tabby.golnk.in">https://tabby.golnk.in</a>
      </footer>
    </Slide>
  );
}

export const slides = [
  {id: '01-welcome', seconds: 7, component: Welcome},
  {id: '02-about-us', seconds: 8, component: About},
  {id: '03-closing', seconds: 8, component: Closing},
];
