// React 19 + Astryx (@astryxdesign/core) + StyleX starter shell for sv.learnvlsi.in
import React from 'react';
import * as stylex from '@stylexjs/stylex';
import { Theme } from '@astryxdesign/core/theme';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Button } from '@astryxdesign/core/Button';
import { systemvMatchaTheme } from './astryx-theme';

const styles = stylex.create({
  stage: {
    maxWidth: 1020,
    marginInline: 'auto',
    padding: 20,
  },
});

export function SystemVShell({ children }: { children: React.ReactNode }) {
  return (
    <Theme theme={systemvMatchaTheme}>
      <VStack gap={4} xstyle={styles.stage}>
        <HStack gap={2} justify="space-between" align="center">
          <strong>SystemV · sv.learnvlsi.in</strong>
          <Button label="Launch Lab 01" variant="primary" />
        </HStack>
        {children}
      </VStack>
    </Theme>
  );
}
