-- Backfill the canonical destination column from existing CMS attributes.
UPDATE cms_content_items SET route_parent = COALESCE(
  NULLIF(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.routeParent')), ''),
  CASE component
    WHEN 'project' THEN '/community' WHEN 'news' THEN '/news' WHEN 'service' THEN '/services'
    WHEN 'enterprise' THEN '/business-profiles' WHEN 'partner-agency' THEN '/partners'
    WHEN 'health-service' THEN '/service-highlights' WHEN 'loan-product' THEN '/service-packages'
    WHEN 'product' THEN '/products-services' WHEN 'team' THEN '/about/team' WHEN 'notice' THEN '/notices'
    WHEN 'report' THEN '/resources' WHEN 'job' THEN '/careers' WHEN 'success-story' THEN '/community/case-studies'
    WHEN 'stat' THEN '/about/impact' WHEN 'operation' THEN '/about/service-approach'
    WHEN 'reason' THEN '/' ELSE '/' END
);
