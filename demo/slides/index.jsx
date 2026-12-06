import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {slides} from './Slides.jsx';

function DemoSlides() {
  return slides.map(({id, seconds, component}) => (
    <Composition
      key={id}
      id={id}
      component={component}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={seconds * 30}
    />
  ));
}

registerRoot(DemoSlides);
