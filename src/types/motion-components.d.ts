import type * as React from "react";

type ElementoMotion = React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> &
  Record<string, unknown>;

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "motion-chart": ElementoMotion;
      "motion-pie": ElementoMotion;
      "motion-stagger": ElementoMotion;
      "motion-reveal": ElementoMotion;
    }
  }
}
