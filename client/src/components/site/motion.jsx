// motion.jsx — the two scroll and text animations the website uses. App.jsx turns them off for reduced motion.
import React from 'react';
import { motion } from 'framer-motion';

const ease = [0.2, 0.8, 0.2, 1];

/** Fades and lifts its content once, when it scrolls into view. */
export function Reveal({ as = 'div', delay = 0, children, ...props }) {
  const Tag = motion[as];
  return (
    <Tag
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.65, ease, delay }}
      {...props}
    >
      {children}
    </Tag>
  );
}

/** A headline whose words rise into place one after another. Screen readers get the plain sentence. */
export function RisingText({ text }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, i) => (
          <React.Fragment key={i}>
            <span className="rise-word">
              <motion.span
                initial={{ y: '105%' }}
                animate={{ y: 0 }}
                transition={{ duration: 0.7, ease, delay: 0.05 + i * 0.055 }}
              >
                {word}
              </motion.span>
            </span>{' '}
          </React.Fragment>
        ))}
      </span>
    </>
  );
}
