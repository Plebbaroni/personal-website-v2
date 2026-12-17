const config = {
  plugins: {
    'postcss-preset-env': {
      stage: 1,
      features: {
        'viewport-unit-variants': true,
      },
    },
  },
};

export default config;
