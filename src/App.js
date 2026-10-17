import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './App.css';
import Card from './components/Card.js';
import BackButton from './components/BackButton.js';
import SECTIONS from './routes.js';

const SITE_NAME = 'Doorkickers 2 Mod Maker';

// Sets the browser tab title for each page
const Page = ({ title, children }) => {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
  }, [title]);
  return children;
};

const LandingPage = () => (
  <div className="min-h-screen bg-gray-900 text-gray-100">
    <div className="max-w-6xl mx-auto py-12">
      <h1 className="text-3xl font-bold text-center mb-8">{SITE_NAME}</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8">
        {SECTIONS.map((section) => (
          <Card
            key={section.path}
            to={`/${section.path}`}
            icon={section.icon}
            title={section.title}
            description={section.description}
          />
        ))}
      </div>
    </div>
  </div>
);

const SectionMenu = ({ section }) => (
  <div className="p-8">
    <BackButton text={'Main Menu'} />
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      {section.items.map((item) => (
        <Card
          key={item.path}
          to={`/${section.path}/${item.path}`}
          icon={item.icon}
          title={item.title}
        />
      ))}
    </div>
  </div>
);

const sectionRoutes = (section) => {
  if (!section.items) {
    const { Component } = section;
    return (
      <Route
        key={section.path}
        path={section.path}
        element={
          <Page title={section.title}>
            <Component />
          </Page>
        }
      />
    );
  }

  return [
    <Route
      key={section.path}
      path={section.path}
      element={
        <Page title={section.title}>
          <SectionMenu section={section} />
        </Page>
      }
    />,
    ...section.items.map(({ path, title, Component }) => (
      <Route
        key={`${section.path}/${path}`}
        path={`${section.path}/${path}`}
        element={
          <Page title={title}>
            <Component />
          </Page>
        }
      />
    )),
  ];
};

const ModMaker = () => (
  <BrowserRouter>
    <Suspense
      fallback={<div className="p-8 text-gray-300">Loading...</div>}
    >
      <Routes>
        <Route
          path="/"
          element={
            <Page>
              <LandingPage />
            </Page>
          }
        />
        {SECTIONS.flatMap(sectionRoutes)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  </BrowserRouter>
);

export default ModMaker;
